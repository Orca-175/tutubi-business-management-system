import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getOrderableKg, getOrderCutoffMillis, getReservationCutoffMillis, roundKg } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, InventorySummary } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

type SummaryTotals = Omit<InventorySummary, 'createdAt' | 'productName'>;

// Rewrites a product's inventory summary from its active batches, instead of
// adjusting it by what changed, so any earlier mistake in the summary is
// corrected the next time it's recalculated.
//
// The orderable and reservable totals depend on the current time as well as
// on the batches, so they're only correct as of the last recalculation.
// writeInventorySummaries recalculates whenever a batch changes, and
// recalculateInventorySummaries recalculates every product at midnight, when
// batches pass the expiry cutoffs.
export async function recalculateInventorySummary(productId: string) {
  const summaryRef = db.collection(collections.inventorySummaries).doc(productId);
  const activeBatchesQuery = db.collection(collections.inventory)
    .where('productId', '==', productId)
    .where('status', '==', 'active');

  await db.runTransaction(async transaction => {
    const [summarySnap, activeBatchesSnap] = await Promise.all([
      transaction.get(summaryRef),
      transaction.get(activeBatchesQuery),
    ]);

    const batches = activeBatchesSnap.docs.map(snap => snap.data() as InventoryEntry);

    // A product that has never had stock doesn't get a summary
    if (!summarySnap.exists && batches.length === 0) {
      return;
    }

    const nowMillis = Date.now();
    const orderCutoffMillis = getOrderCutoffMillis(nowMillis);
    const reservationCutoffMillis = getReservationCutoffMillis(nowMillis);

    const sum = (field: 'currentQuantity' | 'outgoingQuantity' | 'reservedQuantity') =>
      roundKg(batches.reduce((total, batch) => total + batch[field], 0));

    const totals: SummaryTotals = {
      totalCurrentQuantity: sum('currentQuantity'),
      totalOrderableQuantity: getOrderableKg(
        batches.filter(batch => batch.expiresAt.toMillis() > orderCutoffMillis),
      ),
      totalOutgoingQuantity: sum('outgoingQuantity'),
      totalReservableQuantity: getOrderableKg(
        batches.filter(batch => batch.expiresAt.toMillis() > reservationCutoffMillis),
      ),
      totalReservedQuantity: sum('reservedQuantity'),
    };

    if (summarySnap.exists) {
      transaction.update(summaryRef, totals);
    } else {
      transaction.create(summaryRef, {
        ...totals,
        createdAt: Timestamp.now(),
        productName: batches[0].productName,
      } satisfies InventorySummary);
    }
  });
}
