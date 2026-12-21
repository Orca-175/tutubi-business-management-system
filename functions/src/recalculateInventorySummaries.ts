import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/scheduler';
import { BUSINESS_TIME_ZONE } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { recalculateInventorySummary } from './helpers/recalculateInventorySummary';

const db = getFirestore();

// Recalculates every product's inventory summary at midnight. Batches expire
// at midnight, so that's when they pass the cutoffs for orders and
// reservations without any batch being written, which writeInventorySummaries
// can't see.
//
// It also corrects any summary that has gone wrong.
export const recalculateInventorySummaries = onSchedule(
  { schedule: 'every day 00:00', timeZone: BUSINESS_TIME_ZONE },
  async () => {
    const [summarySnaps, activeBatchSnaps] = await Promise.all([
      db.collection(collections.inventorySummaries).get(),
      db.collection(collections.inventory).where('status', '==', 'active').get(),
    ]);

    // Products with a summary, to zero any whose batches are all gone, plus
    // products with stock but no summary yet
    const productIds = new Set([
      ...summarySnaps.docs.map(snap => snap.id),
      ...activeBatchSnaps.docs.map(snap => snap.get('productId') as string),
    ]);

    const results = await Promise.allSettled(
      [...productIds].map(productId => recalculateInventorySummary(productId)),
    );

    const failedProductIds = [...productIds].filter((_, index) => results[index].status === 'rejected');

    if (failedProductIds.length > 0) {
      logger.error(`Couldn't recalculate the inventory summaries of: ${failedProductIds.join(', ')}`);
    }

    logger.info(`Recalculated ${productIds.size - failedProductIds.length} inventory summaries.`);
  },
);
