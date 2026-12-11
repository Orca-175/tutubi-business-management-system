import { type DocumentData, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { FilterFieldOptions } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

// A value of a document that can be offered as a filter option
interface OptionEntry {
  // Options are stored under the field's deepest key (ex. isToBeDelivered for
  // reservationInfo.isToBeDelivered), since that's how TabledPage reads them
  key: string;

  // Full dotted path of the field, used to query the collection
  path: string;

  value: boolean | string;
}

// Updates filterFieldOptions/{collectionString} after a document of the
// collection is created, updated, or deleted.
//
// Only the fields in optionFields (dotted paths, ex. 'role.name') are
// tracked, since only select filters use options. Tracking every field would
// also grow the options document without limit for unique values like
// batch numbers.
//
// Values only in the new document are added. Values only in the old document
// are removed, but only if no other document in the collection still has them,
// so that deleting one of a supplier's purchases doesn't remove the supplier
// from the dropdown.
//
// Everything runs in a transaction, so concurrent writes to the same
// collection can't overwrite each other's changes to the options document.
export async function syncFilterFieldOptions(
  collectionString: string,
  optionFields: string[],
  beforeData: DocumentData | undefined,
  afterData: DocumentData | undefined,
) {
  const getTrackedEntries = (data: DocumentData | undefined) =>
    data ?
      getOptionEntries(data).filter(entry => optionFields.includes(entry.path)) :
      [];

  const beforeEntries = getTrackedEntries(beforeData);
  const afterEntries = getTrackedEntries(afterData);

  const isSameOption = (a: OptionEntry, b: OptionEntry) => a.key === b.key && a.value === b.value;

  const addedEntries = afterEntries.filter(after =>
    !beforeEntries.some(before => isSameOption(before, after)),
  );
  const removedEntries = beforeEntries.filter(before =>
    !afterEntries.some(after => isSameOption(before, after)),
  );

  // Most writes don't touch any tracked values (ex. confirming a purchase)
  if (addedEntries.length === 0 && removedEntries.length === 0) {
    return;
  }

  const optionsRef = db.collection('filterFieldOptions').doc(collectionString);

  await db.runTransaction(async transaction => {
    // Transactions require every read to happen before any write
    const optionsSnap = await transaction.get(optionsRef);

    const unusedEntries: OptionEntry[] = [];

    for (const entry of removedEntries) {
      // The written document is already saved, so a match here is always
      // another document that still uses the value
      const stillUsedSnap = await transaction.get(
        db.collection(collectionString)
          .where(entry.path, '==', entry.value)
          .limit(1),
      );

      if (stillUsedSnap.empty) {
        unusedEntries.push(entry);
      }
    }

    const options: FilterFieldOptions = optionsSnap.exists ?
      optionsSnap.data() as FilterFieldOptions :
      {};

    for (const { key, value } of unusedEntries) {
      // Left as an empty array instead of deleted, since the filter inputs
      // expect an array for every configured field
      options[key] = (options[key] ?? []).filter(option => option !== value);
    }

    for (const { key, value } of addedEntries) {
      if (!options[key]) {
        options[key] = [value];
      } else if (!options[key].includes(value)) {
        options[key].push(value);
      }
    }

    transaction.set(optionsRef, options);
  });
}

// Collects the string and boolean values of a document, including those in
// nested objects. Numbers, timestamps, arrays, and nulls are skipped, since
// they aren't filtered with dropdowns.
function getOptionEntries(data: DocumentData, parentPath = ''): OptionEntry[] {
  return Object.entries(data).flatMap(([key, value]): OptionEntry[] => {
    const path = parentPath ? `${parentPath}.${key}` : key;

    if (
      value === null ||
      value === undefined ||
      value instanceof Timestamp ||
      Array.isArray(value)
    ) {
      return [];
    }

    if (typeof value === 'object') {
      return getOptionEntries(value, path);
    }

    if (typeof value === 'string' || typeof value === 'boolean') {
      return [{ key, path, value }];
    }

    return [];
  });
}
