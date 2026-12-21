import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, InventorySummary } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

type SummaryQuantities = Pick<
  InventorySummary,
  'totalCurrentQuantity' | 'totalOutgoingQuantity' | 'totalReservedQuantity'
>;

const NO_QUANTITIES: SummaryQuantities = {
  totalCurrentQuantity: 0,
  totalOutgoingQuantity: 0,
  totalReservedQuantity: 0,
};

// Keeps each product's inventory summary equal to the totals of its active
// batches. Depleted, spoiled and discarded batches aren't counted, so a batch's
// quantities leave the summary when it stops being active, and come back if
// it's made active again.
//
// Every write is handled the same way: the summary changes by what the batch
// counts for after the write minus what it counted for before. A batch that
// doesn't exist counts for nothing.
export const writeInventorySummaries = onDocumentWritten(
  `${collections.inventory}/{inventoryEntryId}`,
  async event => {
    const before = event.data!.before.data() as InventoryEntry | undefined;
    const after = event.data!.after.data() as InventoryEntry | undefined;

    const entry = after ?? before;

    if (!entry) {
      return;
    }

    const countedBefore = getCountedQuantities(before);
    const countedAfter = getCountedQuantities(after);

    const diff: SummaryQuantities = {
      totalCurrentQuantity: countedAfter.totalCurrentQuantity - countedBefore.totalCurrentQuantity,
      totalOutgoingQuantity: countedAfter.totalOutgoingQuantity - countedBefore.totalOutgoingQuantity,
      totalReservedQuantity: countedAfter.totalReservedQuantity - countedBefore.totalReservedQuantity,
    };

    // e.g. a change to the dates, or an inactive batch being written
    if (Object.values(diff).every(quantity => quantity === 0)) {
      return;
    }

    const inventorySummaryRef = db.collection(collections.inventorySummaries).doc(entry.productId);

    await db.runTransaction(async transaction => {
      const inventorySummarySnap = await transaction.get(inventorySummaryRef);

      // The first time a product is counted, its summary is created
      if (!inventorySummarySnap.exists) {
        transaction.create(inventorySummaryRef, {
          ...diff,
          createdAt: Timestamp.now(),
          productName: entry.productName,
        } satisfies InventorySummary);

        return;
      }

      const summary = inventorySummarySnap.data() as InventorySummary;

      transaction.update(inventorySummaryRef, {
        totalCurrentQuantity: summary.totalCurrentQuantity + diff.totalCurrentQuantity,
        totalOutgoingQuantity: summary.totalOutgoingQuantity + diff.totalOutgoingQuantity,
        totalReservedQuantity: summary.totalReservedQuantity + diff.totalReservedQuantity,
      } satisfies SummaryQuantities);
    });
  },
);

// What a batch adds to its product's summary
function getCountedQuantities(entry: InventoryEntry | undefined): SummaryQuantities {
  if (entry?.status !== 'active') {
    return NO_QUANTITIES;
  }

  return {
    totalCurrentQuantity: entry.currentQuantity,
    totalOutgoingQuantity: entry.outgoingQuantity,
    totalReservedQuantity: entry.reservedQuantity,
  };
}
