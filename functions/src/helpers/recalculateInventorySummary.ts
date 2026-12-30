import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getOrderableKg, getOrderCutoffMillis, getReservationCutoffMillis, roundKg } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, InventorySummary, Product } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

type SummaryFields = Omit<InventorySummary, 'createdAt'>;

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
  const productRef = db.collection(collections.products).doc(productId);
  const activeBatchesQuery = db.collection(collections.inventory)
    .where('productId', '==', productId)
    .where('status', '==', 'Active');

  await db.runTransaction(async transaction => {
    const [summarySnap, productSnap, activeBatchesSnap] = await Promise.all([
      transaction.get(summaryRef),
      transaction.get(productRef),
      transaction.get(activeBatchesQuery),
    ]);

    const batches = activeBatchesSnap.docs.map(snap => snap.data() as InventoryEntry);

    const product = productSnap.data() as Product | undefined;

    // A deleted product keeps its summary only while it still has stock
    if (!product && batches.length === 0) {
      transaction.delete(summaryRef);
      return;
    }

    // A product that has never had stock doesn't get a summary
    if (!summarySnap.exists && batches.length === 0) {
      return;
    }

    const nowMillis = Date.now();
    const orderCutoffMillis = getOrderCutoffMillis(nowMillis);
    const reservationCutoffMillis = getReservationCutoffMillis(nowMillis);

    const sum = (field: 'currentQuantity' | 'outgoingQuantity' | 'reservedQuantity') =>
      roundKg(batches.reduce((total, batch) => total + batch[field], 0));

    const fields: SummaryFields = {
      productName: product?.name ?? batches[0].productName,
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
      transaction.update(summaryRef, fields);
    } else {
      transaction.create(summaryRef, {
        ...fields,
        createdAt: Timestamp.now(),
      } satisfies InventorySummary);
    }
  });
}
