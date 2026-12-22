import { getFirestore, QueryDocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/scheduler';
import { BUSINESS_TIME_ZONE } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

// Marks active batches whose expiry date has arrived as expired. Batches
// expire at midnight (see getExpiresAtMillis), so this runs at midnight.
// writeInventorySummaries then takes them out of their products' summaries.
//
// A batch that still has stock reserved for or going out to an order is
// skipped, so an order is never left pointing to a batch that's no longer
// active. It's checked again every night, and is marked once its orders are
// done with it.
export const markExpiredBatches = onSchedule(
  { schedule: 'every day 00:00', timeZone: BUSINESS_TIME_ZONE },
  async () => {
    const expiredSnaps = (await db.collection(collections.inventory)
      .where('status', '==', 'active')
      .where('expiresAt', '<=', Timestamp.now())
      .get()).docs as QueryDocumentSnapshot<InventoryEntry>[];

    const committedSnaps = expiredSnaps.filter(snap => {
      const { outgoingQuantity, reservedQuantity } = snap.data();

      return outgoingQuantity > 0 || reservedQuantity > 0;
    });

    const uncommittedSnaps = expiredSnaps.filter(snap => !committedSnaps.includes(snap));

    const results = await Promise.allSettled(uncommittedSnaps.map(snap => (
      // Fails if the batch changed since it was read (ex. an order just
      // committed stock from it), so it isn't marked based on stale data
      snap.ref.update(
        { status: 'expired' } satisfies Partial<InventoryEntry>,
        { lastUpdateTime: snap.updateTime },
      )
    )));

    const failedCount = results.filter(result => result.status === 'rejected').length;

    logger.info(`Marked ${uncommittedSnaps.length - failedCount} batches as expired.`);

    if (failedCount > 0) {
      // They'll be checked again on the next run
      logger.warn(`${failedCount} expired batches changed while being marked and were skipped.`);
    }

    for (const snap of committedSnaps) {
      const { batchNumber, outgoingQuantity, productName, reservedQuantity } = snap.data();

      logger.warn(
        `${productName} batch ${batchNumber} (${snap.id}) has expired but still has ` +
        `${outgoingQuantity} kg outgoing and ${reservedQuantity} kg reserved for orders. ` +
        'It stays active until those orders are done with it.',
      );
    }
  },
);
