import { getFirestore, QueryDocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { DocumentSnapshot } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, LedgerSale, Order } from 'shared/interfaces/firestore-collections';

import { recordTransaction } from './helpers/recordTransaction';

const db = getFirestore();

export const handleOrderWrites = onDocumentWritten(`${collections.orders}/{orderId}`, async event => {
  const before = event.data!.before;
  const after = event.data!.after;

  writeBatchInfoFromOrder(before, after);

  const isUpdate = before.exists && after.exists;
  if (isUpdate) {
    const beforeData = before.data()! as Order;
    const afterData = after.data()! as Order;

    // A sale is only recorded once the money is in: on delivery for cash
    // orders, or when the payment provider reports it for cashless orders
    if (afterData.paymentStatus === 'Paid' && beforeData.paymentStatus !== 'Paid') {
      recordPaidOrderToLedger(afterData);
    }
  }
});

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

  recordTransaction({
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
 
async function writeBatchInfoFromOrder(before: DocumentSnapshot, after: DocumentSnapshot) {
  const isCreated = !before.exists && after.exists;
  const isUpdate = before.exists && after.exists;
  const isDelete = before.exists && !after.exists;

  if (isCreated) {
    const createdDoc = after;
    const createdData = createdDoc.data()! as Order;

    const daysToMillis = (days: number) => {
      const dayInMillis = 24 * 60 * 60 * 1000;

      return days * dayInMillis;
    };

    const now = Timestamp.now();
    const cutoff = Timestamp.fromMillis(now.toMillis() + daysToMillis(3));

    for (const [index, item] of createdData.itemList.entries()) {

      // Find batches that have more than 3 days left to expire
      const inventoryEntriesDocSnaps = (await db.collection(collections.inventory)
        .where('productId', '==', item.productId)
        .where('expiresAt', '>', cutoff)
        .orderBy('expiresAt', 'asc')
        .get()
      ).docs as QueryDocumentSnapshot<InventoryEntry>[];

      if (inventoryEntriesDocSnaps.length === 0) {
        return;
      }

      // Find first batch with available quantity
      const inventoryEntryDocSnap = inventoryEntriesDocSnaps.find(docSnap => {
        const data = docSnap.data() as InventoryEntry;

        if (data.currentQuantity >= data.outgoingQuantity + data.reservedQuantity + item.quantity) {
          return true;
        }

        return false;
      });
      if (!inventoryEntryDocSnap) {
        // A client should not be able to place an order if no batch satisfies it in the first place
        throw new Error('Available batch not found.');
      }
      const inventoryEntryData = inventoryEntryDocSnap.data() as InventoryEntry;

      // Update quantities of batch in inventory
      if (createdData.status === 'Reserved') {
        await db.collection(collections.inventory)
          .doc(inventoryEntryDocSnap.id)
          .update({
            reservedQuantity: inventoryEntryData.reservedQuantity + item.quantity,
          } satisfies Partial<InventoryEntry>);
      } else {
        await db.collection(collections.inventory)
          .doc(inventoryEntryDocSnap.id)
          .update({
            outgoingQuantity: inventoryEntryData.outgoingQuantity + item.quantity,
          } satisfies Partial<InventoryEntry>);
      }

      const itemList = createdData.itemList;
      itemList[index] = {
        ...itemList[index],
        batchNumber: inventoryEntryData.batchNumber,
        inventoryEntryId: inventoryEntryDocSnap.id,
      };
      // Update batch number field of order
      await db.collection(collections.orders)
        .doc(createdDoc.id)
        .update({
          itemList: itemList,
        } satisfies Partial<Order>);
    }

  }

  if (isUpdate) {
    const beforeData = before.data()! as Order;
    const afterData = after.data()! as Order;

    // Handle change in status
    if (afterData.status !== beforeData.status) {
      for (const item of afterData.itemList) {
        const inventoryEntryDocSnap = await db.collection(collections.inventory)
          .doc(item.inventoryEntryId)
          .get();

        if (!inventoryEntryDocSnap.exists) {
          throw Error('Inventory batch not found.');
        }
        const inventoryEntryData = inventoryEntryDocSnap.data()! as InventoryEntry;

        if (afterData.status === 'Received') {
          if (beforeData.status !== 'Out for delivery') {
            throw new Error('Order status set to "Received" before being set to "Out for delivery".');
          }

          await db.collection(collections.inventory)
            .doc(item.inventoryEntryId)
            .update({
              currentQuantity: inventoryEntryData.currentQuantity - item.quantity,
              outgoingQuantity: inventoryEntryData.outgoingQuantity - item.quantity,
            } satisfies Partial<InventoryEntry>);
        }

        if (afterData.status === 'Confirmed' && beforeData.status === 'Reserved') {
          await db.collection(collections.inventory)
            .doc(item.inventoryEntryId)
            .update({
              outgoingQuantity: inventoryEntryData.outgoingQuantity + item.quantity,
              reservedQuantity: inventoryEntryData.reservedQuantity - item.quantity,
            } satisfies Partial<InventoryEntry>);
        }

        if (afterData.status === 'Cancelled') {
          if (beforeData.status === 'Confirmed') {
            await db.collection(collections.inventory)
              .doc(item.inventoryEntryId)
              .update({
                outgoingQuantity: inventoryEntryData.outgoingQuantity - item.quantity,
              } satisfies Partial<InventoryEntry>);
          }

          if (beforeData.status === 'Reserved') {
            await db.collection(collections.inventory)
              .doc(item.inventoryEntryId)
              .update({
                reservedQuantity: inventoryEntryData.reservedQuantity - item.quantity,
              } satisfies Partial<InventoryEntry>);
          }
        }
      }
    }
  }

  if (isDelete) {
    const deletedData = before.data()! as Order;

    for (const item of deletedData.itemList) {
      const inventoryEntryDocSnap = await db.collection(collections.inventory)
        .doc(item.inventoryEntryId)
        .get();

      if (!inventoryEntryDocSnap.exists) {
        throw Error('Inventory batch not found.');
      }
      const inventoryEntryData = inventoryEntryDocSnap.data()! as InventoryEntry;

      if (deletedData.status !== 'Received') {
        const updatedData = deletedData.isReservation ? (
          { reservedQuantity:  inventoryEntryData.reservedQuantity - item.quantity }
        ) : (
          { outgoingQuantity: inventoryEntryData.outgoingQuantity - item.quantity }
        );

        await db.collection(collections.inventory)
          .doc(item.inventoryEntryId)
          .update(updatedData satisfies Partial<InventoryEntry>);
      }
    }
  }
}

