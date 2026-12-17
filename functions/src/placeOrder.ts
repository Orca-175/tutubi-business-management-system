import { FieldValue, getFirestore, QueryDocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { fullNameToString } from 'shared/helpers';
import { Shortage } from 'shared/interfaces';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { Client, InventoryEntry, Order, Product } from 'shared/interfaces/firestore-collections';

import { stockLocationFields, stockLocations } from './helpers/stockLocations';

const db = getFirestore();

// Quantities can be ordered in multiples of this many kg
const QUANTITY_STEP_KG = 0.5;

// Days a reservation is held before unreserveOrders cancels it
const UNRESERVE_DAYS = 5;

// Batches with this many days or fewer left before expiring aren't sold, which
// leaves time to deliver the order and for the customer to use it. Counted
// from the end of the hold for reservations.
const EXPIRY_CUTOFF_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

interface Arguments {
  // Only admins can place an order for someone else. Customers always order
  // for themselves.
  customerId?: string;

  isReservation: boolean;

  items: {
    productId: string;
    quantity: number;
  }[];

  // Required for regular orders. Reservations choose one later, when the
  // customer follows through.
  paymentMethod?: Order['paymentMethod'];
}

// Places an order with its prices worked out and its stock allocated here,
// instead of by the client, so neither can be tampered with.
//
// Each product is taken from the soonest-expiring active batches first. When
// one batch can't cover a product, it's split across several, giving one
// itemList entry per batch, so a product can appear more than once in an
// order (see Order.itemList).
//
// Everything happens in one transaction: the batches are read, the order is
// written, and the batches' quantities are updated together. If another order
// claims the same stock first, the transaction retries with the new
// quantities, so stock can't be oversold. If any product is short, nothing is
// written and the error lists every shortage.
//
// handleOrderWrites does nothing when an order is created, since the stock is
// already counted here. It only handles later changes to the order.
export const placeOrder = onCall<Arguments>(async request => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You need to be signed in to place an order.');
  }

  const isAdmin = request.auth.token.admin === true;
  const { customerId: requestedCustomerId, isReservation, paymentMethod } = request.data;

  if (requestedCustomerId && !isAdmin) {
    throw new HttpsError('permission-denied', 'Only admins can place orders for other customers.');
  }

  const customerId = requestedCustomerId ?? request.auth.uid;
  const requestedQuantities = validateArguments(request.data);

  const orderRef = db.collection(collections.orders).doc();

  await db.runTransaction(async transaction => {
    const clientSnap = await transaction.get(db.collection(collections.clients).doc(customerId));

    if (!clientSnap.exists) {
      throw new HttpsError('not-found', 'Customer not found.');
    }

    const client = clientSnap.data() as Client;

    const now = Timestamp.now();

    const orderCutoff = Timestamp.fromMillis(now.toMillis() + EXPIRY_CUTOFF_DAYS * DAY_MS);

    // A reservation may only be followed through on its last day, so its
    // batches need to last through the hold as well
    const reservationCutoff = Timestamp.fromMillis(orderCutoff.toMillis() + UNRESERVE_DAYS * DAY_MS);
    const cutoff = isReservation ? reservationCutoff : orderCutoff;

    // Transactions require every read to happen before any write
    const productEntries = await Promise.all([...requestedQuantities].map(async ([productId, quantity]) => {
      const [productSnap, batchesSnap] = await Promise.all([
        transaction.get(db.collection(collections.products).doc(productId)),
        transaction.get(db.collection(collections.inventory)
          .where('productId', '==', productId)
          .where('status', '==', 'active')
          .where('expiresAt', '>', orderCutoff)
          .orderBy('expiresAt', 'asc')),
      ]);

      if (!productSnap.exists) {
        throw new HttpsError('not-found', `Product ${productId} not found.`);
      }

      // Includes batches too old for a reservation, so a shortage can tell the
      // customer how much they could order instead
      const orderableBatchSnaps = batchesSnap.docs as QueryDocumentSnapshot<InventoryEntry>[];

      return {
        batchSnaps: orderableBatchSnaps.filter(snap => (
          snap.data().expiresAt.toMillis() > cutoff.toMillis()
        )),
        orderableBatchSnaps,
        product: productSnap.data() as Product,
        productId,
        quantity,
      };
    }));

    const itemList: Order['itemList'] = [];
    const shortages: Shortage[] = [];

    // Quantity changes to write to each batch
    const batchChanges = new Map<string, number>();

    for (const { batchSnaps, orderableBatchSnaps, product, productId, quantity } of productEntries) {
      let remaining = quantity;

      for (const batchSnap of batchSnaps) {
        if (remaining <= 0) {
          break;
        }

        const batch = batchSnap.data();
        const available = getAvailableKg(batch);

        if (available <= 0) {
          continue;
        }

        const taken = Math.min(remaining, available);
        remaining = roundKg(remaining - taken);

        const totalCost = roundMoney(batch.priceCost * taken);
        const totalRevenue = roundMoney(product.price * taken);

        itemList.push({
          batchNumber: batch.batchNumber,
          inventoryEntryId: batchSnap.id,
          priceCost: batch.priceCost,
          priceSold: product.price,
          productId,
          productName: product.name,
          profit: roundMoney(totalRevenue - totalCost),
          quantity: taken,
          totalCost,
          totalRevenue,
        });

        batchChanges.set(batchSnap.id, taken);
      }

      if (remaining > 0) {
        shortages.push({
          available: getOrderableKg(batchSnaps),
          availableToOrder: getOrderableKg(orderableBatchSnaps),
          productId,
          productName: product.name,
          requested: quantity,
        });
      }
    }

    if (shortages.length > 0) {
      const shortageList = shortages
        .map(shortage => `${shortage.productName} (${shortage.available} of ${shortage.requested} kg available)`)
        .join(', ');

      throw new HttpsError(
        'failed-precondition',
        `Not enough stock for ${shortageList}.`,
        { shortages },
      );
    }

    const status: Order['status'] = isReservation ? 'Reserved' : 'New';

    const order: Order = {
      createdAt: now,
      customerAddress: client.address,
      customerId,
      customerName: client.name,
      customerNameString: fullNameToString(client.name),
      isReservation,
      itemList,
      paymentStatus: 'Unpaid',
      status,
      totalProfit: roundMoney(itemList.reduce((sum, item) => sum + item.profit, 0)),
      totalRevenue: roundMoney(itemList.reduce((sum, item) => sum + item.totalRevenue, 0)),
      ...(paymentMethod && { paymentMethod }),
      ...(isReservation && {
        unreserveAt: Timestamp.fromMillis(now.toMillis() + UNRESERVE_DAYS * DAY_MS),
      }),
    };

    transaction.create(orderRef, order);

    // A new order's stock goes wherever its status says, the same way
    // handleOrderWrites moves it on later changes
    const [field, sign] = stockLocationFields[stockLocations[status]!];

    for (const [inventoryEntryId, quantity] of batchChanges) {
      transaction.update(db.collection(collections.inventory).doc(inventoryEntryId), {
        [field]: FieldValue.increment(sign * quantity),
      });
    }
  });

  return { orderId: orderRef.id };
});

// Quantity of a batch that no other order has claimed
function getAvailableKg(batch: InventoryEntry) {
  return roundKg(batch.currentQuantity - batch.outgoingQuantity - batch.reservedQuantity);
}

// Total available quantity of the batches, rounded down to a quantity that
// can be ordered
function getOrderableKg(batchSnaps: QueryDocumentSnapshot<InventoryEntry>[]) {
  const total = roundKg(batchSnaps.reduce(
    (sum, snap) => sum + Math.max(0, getAvailableKg(snap.data())),
    0,
  ));

  return Math.floor(total / QUANTITY_STEP_KG) * QUANTITY_STEP_KG;
}

// Rounds to the gram, so splitting quantities doesn't leave floating point
// remainders like 0.30000000000000004
function roundKg(kg: number) {
  return Math.round(kg * 1000) / 1000;
}

// Rounds to the centavo
function roundMoney(amount: number) {
  return Math.round(amount * 100) / 100;
}

// Checks the arguments and returns the quantity requested of each product,
// with repeated products combined
function validateArguments({ isReservation, items, paymentMethod }: Arguments) {
  if (typeof isReservation !== 'boolean') {
    throw new HttpsError('invalid-argument', 'isReservation must be true or false.');
  }

  if (isReservation && paymentMethod) {
    throw new HttpsError('invalid-argument', 'A reservation\'s payment method is chosen when the customer follows through.');
  }

  if (!isReservation && paymentMethod !== 'cash' && paymentMethod !== 'cashless') {
    throw new HttpsError('invalid-argument', 'Choose a payment method of cash or cashless.');
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpsError('invalid-argument', 'An order needs at least one item.');
  }

  const requestedQuantities = new Map<string, number>();

  for (const item of items) {
    if (typeof item?.productId !== 'string' || item.productId === '') {
      throw new HttpsError('invalid-argument', 'Every item needs a product.');
    }

    const isValidQuantity = typeof item.quantity === 'number' &&
      item.quantity > 0 &&
      Number.isInteger(item.quantity / QUANTITY_STEP_KG);

    if (!isValidQuantity) {
      throw new HttpsError('invalid-argument', `Quantities must be in steps of ${QUANTITY_STEP_KG} kg.`);
    }

    requestedQuantities.set(
      item.productId,
      (requestedQuantities.get(item.productId) ?? 0) + item.quantity,
    );
  }

  return requestedQuantities;
}
