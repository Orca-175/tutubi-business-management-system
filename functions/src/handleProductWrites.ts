import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, Product } from 'shared/interfaces/firestore-collections';

import { recalculateInventorySummary } from './helpers/recalculateInventorySummary';

const db = getFirestore();

// Keeps the inventory in step with a product that's renamed or deleted.
// Orders, purchases and the ledger keep the name the product had at the time.
export const handleProductWrites = onDocumentWritten(`${collections.products}/{productId}`, async event => {
  const before = event.data?.before.data() as Product | undefined;
  const after = event.data?.after.data() as Product | undefined;
  const { productId } = event.params;

  // A new product doesn't have any stock yet
  if (!before || before.name === after?.name) {
    return;
  }

  if (after) {
    const batchSnaps = await db.collection(collections.inventory).where('productId', '==', productId).get();
    const writer = db.bulkWriter();

    for (const batchSnap of batchSnaps.docs) {
      writer.update(batchSnap.ref, { productName: after.name } satisfies Partial<InventoryEntry>);
    }

    await writer.close();
  }

  await recalculateInventorySummary(productId);
});
