import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentWritten } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, LedgerSale, Order } from 'shared/interfaces/firestore-collections';

import { recordTransaction } from './helpers/recordTransaction';
import { type StockLocation, stockLocationFields, stockLocations } from './helpers/stockLocations';

const db = getFirestore();

// Every quantity change an order causes after it's placed goes through here,
// so the inventory stays consistent for any order of status changes.
export const handleOrderWrites = onDocumentWritten(`${collections.orders}/{orderId}`, async event => {
  const before = event.data!.before;
  const after = event.data!.after;

  // placeOrder allocates a new order's stock in the same transaction that
  // creates it, so there's nothing left to do
  if (!before.exists) {
    return;
  }

  const beforeData = before.data() as Order;

  if (!after.exists) {
    // A deleted order no longer holds any stock. A received order's stock
    // isn't put back, since the customer still has it.
    const deletedLocation = stockLocations[beforeData.status];
    await moveStock(
      beforeData.itemList,
      deletedLocation === 'consumed' ? null : deletedLocation,
      null,
    );
    return;
  }

  const afterData = after.data() as Order;

  if (afterData.status !== beforeData.status) {
    // Should be prevented by the UI and Firestore rules. The stock is still
    // moved, so the inventory matches the order's status.
    if (afterData.status === 'Received' && beforeData.status !== 'Out for delivery') {
      logger.warn(`Order ${after.id} was set to "Received" from "${beforeData.status}" instead of "Out for delivery".`);
    }

    await moveStock(
      afterData.itemList,
      stockLocations[beforeData.status],
      stockLocations[afterData.status],
    );
  }

  // A sale is only recorded once the money is in: on delivery for cash
  // orders, or when the payment provider reports it for cashless orders
  if (afterData.paymentStatus === 'Paid' && beforeData.paymentStatus !== 'Paid') {
    await recordPaidOrderToLedger(afterData);
  }
});

// Moves each item's quantity in its inventory batch from one stock location
// to another. Uses increments instead of reading and writing the quantities,
// so concurrent changes to the same batch can't overwrite each other, and a
// single batched write, so either every batch is updated or none are.
async function moveStock(
  itemList: Order['itemList'],
  from: StockLocation,
  to: StockLocation,
) {
  if (from === to) {
    return;
  }

  // Changes are totaled per batch first, in case two items share one
  const changesByBatch = new Map<string, Partial<Record<keyof InventoryEntry, number>>>();

  for (const item of itemList) {
    if (item.inventoryEntryId === '') {
      // Only happens if the order was written directly instead of through
      // placeOrder, so it never had stock allocated
      logger.warn(`${item.productName} has no inventory batch, so its stock wasn't moved.`);
      continue;
    }

    const changes = changesByBatch.get(item.inventoryEntryId) ?? {};

    if (from) {
      const [field, sign] = stockLocationFields[from];
      changes[field] = (changes[field] ?? 0) - sign * item.quantity;
    }

    if (to) {
      const [field, sign] = stockLocationFields[to];
      changes[field] = (changes[field] ?? 0) + sign * item.quantity;
    }

    changesByBatch.set(item.inventoryEntryId, changes);
  }

  if (changesByBatch.size === 0) {
    return;
  }

  const batch = db.batch();

  for (const [inventoryEntryId, changes] of changesByBatch) {
    batch.update(
      db.collection(collections.inventory).doc(inventoryEntryId),
      Object.fromEntries(
        Object.entries(changes).map(([field, amount]) => [field, FieldValue.increment(amount)]),
      ),
    );
  }

  // Fails without changing anything if a batch no longer exists
  await batch.commit();
}

async function recordPaidOrderToLedger(paidOrder: Order) {
  const itemList: LedgerSale['itemList'] = paidOrder.itemList.map(item => {
    return {
      priceCost: item.priceCost,
      priceSold: item.priceSold,
      productId: item.productId,
      productName: item.productName,
      profit: item.profit,
      quantity: item.quantity,
      totalCost: item.totalCost,
      totalRevenue: item.totalRevenue,
    };
  });

  await recordTransaction({
    credit: {
      account: 'Sales Revenue',
      value: paidOrder.totalRevenue,
    },
    debit: {
      account: 'Cash',
      value: paidOrder.totalRevenue,
    },
    sale: {
      createdAt: Timestamp.now(),
      customerId: paidOrder.customerId,
      customerName: paidOrder.customerName,
      customerNameString: paidOrder.customerNameString,
      itemList: itemList,
      totalProfit: paidOrder.totalProfit,
      totalRevenue: paidOrder.totalRevenue,
      transactionId: 0,
    },
  });
}
