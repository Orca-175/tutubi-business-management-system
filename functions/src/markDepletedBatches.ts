import { logger } from 'firebase-functions';
import { onDocumentUpdated } from 'firebase-functions/firestore';
import { roundKg } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry } from 'shared/interfaces/firestore-collections';

// Firestore's error code for a failed precondition, like a stale lastUpdateTime
const FAILED_PRECONDITION = 9;

// Keeps a batch's status in step with its stock, whatever changed its
// quantities (orders, storefront sales, admin edits):
//
// - An active batch with nothing left becomes depleted
// - A depleted batch that gets stock back becomes active again, ex. when a
//   received order is cancelled and handleOrderWrites returns its quantity.
//   If it's past its expiry date, markExpiredBatches marks it at midnight.
//
// Spoiled, discarded and expired batches are left alone, since they were set
// on purpose.
//
// Writing the status triggers this again, but the status then already
// matches the stock, so nothing more is written.
export const markDepletedBatches = onDocumentUpdated(
  `${collections.inventory}/{inventoryEntryId}`,
  async event => {
    const afterSnap = event.data?.after;
    const batch = afterSnap?.data() as InventoryEntry | undefined;

    if (!afterSnap || !batch) {
      return;
    }

    // Quantities are changed with increments, so 0 can end up as something
    // like 1e-15
    const currentQuantity = roundKg(batch.currentQuantity);
    const isCommitted = roundKg(batch.outgoingQuantity) > 0 || roundKg(batch.reservedQuantity) > 0;

    let newStatus: InventoryEntry['status'] | null = null;

    if (batch.status === 'active' && currentQuantity <= 0) {
      // Outgoing and reserved stock is part of the current stock, so either
      // of these means the quantities are wrong. The batch is left active so
      // the problem isn't hidden behind a depleted status.
      if (currentQuantity < 0 || isCommitted) {
        logger.error(
          `${batch.productName} batch ${batch.batchNumber} (${afterSnap.id}) has inconsistent quantities: ` +
          `${batch.currentQuantity} kg current, ${batch.outgoingQuantity} kg outgoing, ` +
          `${batch.reservedQuantity} kg reserved. It was left active.`,
        );
        return;
      }

      newStatus = 'depleted';
    } else if (batch.status === 'depleted' && currentQuantity > 0) {
      newStatus = 'active';
    }

    if (!newStatus) {
      return;
    }

    try {
      // Fails if the batch changed since this event, so a newer change isn't
      // overwritten. That change triggers this again with the latest data.
      await afterSnap.ref.update(
        { status: newStatus } satisfies Partial<InventoryEntry>,
        { lastUpdateTime: afterSnap.updateTime },
      );
    } catch (error) {
      if ((error as { code?: number }).code === FAILED_PRECONDITION) {
        logger.info(`Batch ${afterSnap.id} changed before it could be marked ${newStatus}. A newer event will handle it.`);
        return;
      }

      throw error;
    }
  },
);
