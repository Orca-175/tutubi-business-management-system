import { onDocumentWritten } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry } from 'shared/interfaces/firestore-collections';

import { recalculateInventorySummary } from './helpers/recalculateInventorySummary';

// Recalculates a product's inventory summary whenever one of its batches is
// created, changed or deleted.
export const writeInventorySummaries = onDocumentWritten(
  `${collections.inventory}/{inventoryEntryId}`,
  async event => {
    const entry = (event.data?.after.data() ?? event.data?.before.data()) as InventoryEntry | undefined;

    if (entry) {
      await recalculateInventorySummary(entry.productId);
    }
  },
);
