import { getFirestore, QueryDocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/scheduler';
import { BUSINESS_TIME_ZONE } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { Order } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

// Cancels reservations whose unreserveAt has passed without the customer
// following through. Cancelling a 'Reserved' order makes handleOrderWrites
// release its reservedQuantity back to the inventory.
//
// unreserveAt falls on midnight (see getUnreserveAtMillis), so this runs at
// midnight to end each hold on time.
export const unreserveOrders = onSchedule({ schedule: 'every day 00:00', timeZone: BUSINESS_TIME_ZONE }, async () => {
  // Only 'Reserved' orders are still waiting on the customer. Once confirmed,
  // a reservation is a regular order and must not be cancelled.
  const expiredSnaps = (await db.collection(collections.orders)
    .where('status', '==', 'Reserved')
    .where('unreserveAt', '<=', Timestamp.now())
    .get()).docs as QueryDocumentSnapshot<Order>[];

  // A customer follows through by choosing a payment method, so those are
  // kept until the business confirms them. Firestore can't query for a
  // missing field, so this is filtered here.
  const uncommittedSnaps = expiredSnaps.filter(snap => !snap.data().paymentMethod);

  const results = await Promise.allSettled(uncommittedSnaps.map(snap => (
    // Fails if the order changed since it was read (ex. the customer
    // committed just now), so it isn't cancelled based on stale data
    snap.ref.update(
      { status: 'Cancelled' } satisfies Partial<Order>,
      { lastUpdateTime: snap.updateTime },
    )
  )));

  const failedCount = results.filter(result => result.status === 'rejected').length;

  logger.info(`Cancelled ${uncommittedSnaps.length - failedCount} expired reservations.`);

  if (failedCount > 0) {
    // They'll be checked again on the next run
    logger.warn(`${failedCount} expired reservations changed while being cancelled and were skipped.`);
  }
});
