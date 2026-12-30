import type { InventoryEntry, InventoryEntryData } from 'shared/interfaces/firestore-collections';

import { FirebaseError } from 'firebase/app';
import { doc, runTransaction } from 'firebase/firestore';
import { roundKg } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../converters/collectionConverter';
import { db } from '../firebase';

// The statuses staff can give a batch. 'Depleted' and 'Expired' are set by
// the system.
export type StaffBatchStatus = Extract<InventoryEntry['status'], 'Active' | 'Discarded' | 'Spoiled'>;

const STAFF_BATCH_STATUSES: StaffBatchStatus[] = ['Active', 'Spoiled', 'Discarded'];

// The batch isn't in the state the user saw when they chose the status
export class BatchChangedError extends Error {
  constructor() {
    super('This batch has changed since you opened it. Please check it and try again.');
    this.name = 'BatchChangedError';
  }
}

// Changes only the status. The batch keeps its currentQuantity, which is how
// much was lost once it's spoiled or discarded. writeInventorySummaries then
// takes it out of the product's summary.
export async function changeBatchStatus(shownBatch: InventoryEntryData, status: StaffBatchStatus) {
  const batchRef = doc(db, collections.inventory, shownBatch.docId)
    .withConverter(getCollectionConverter<InventoryEntry>());

  try {
    await runTransaction(db, async transaction => {
      const batch = (await transaction.get(batchRef)).data();

      if (
        !batch ||
        batch.status !== shownBatch.status ||
        // The user was told how much would be lost
        batch.currentQuantity !== shownBatch.currentQuantity ||
        getCommittedKg(batch) > 0 ||
        !getNextBatchStatuses(batch).includes(status)
      ) {
        throw new BatchChangedError();
      }

      transaction.update(batchRef, { status });
    });
  } catch (error) {
    // If the batch changes between the read and the write, the rules can
    // refuse the change before the transaction gets to retry
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      throw new BatchChangedError();
    }

    throw error;
  }
}

// How much of a batch is set aside for orders. Its status can't be changed
// until those orders are done with it, so an order is never left pointing to
// a batch that's no longer active.
export function getCommittedKg(batch: InventoryEntry) {
  return roundKg(batch.outgoingQuantity + batch.reservedQuantity);
}

// The statuses staff can change a batch to. The Firestore rules allow the
// same ones, so a change here has to be made there too.
export function getNextBatchStatuses(batch: InventoryEntry): StaffBatchStatus[] {
  // Set by the system, and final
  if (batch.status === 'Depleted' || batch.status === 'Expired') {
    return [];
  }

  return STAFF_BATCH_STATUSES.filter(status => (
    status !== batch.status &&
    // A lost batch can be made active again to undo a mistake, unless it has
    // expired since
    (status !== 'Active' || batch.expiresAt.toMillis() > Date.now())
  ));
}
