import {
  and,
  collection,
  doc,
  type FirestoreDataConverter,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  type QueryFilterConstraint,
  type QueryNonFilterConstraint,
  startAt,
} from 'firebase/firestore';

import { db } from '../firebase';

// Gets the first page of a table. Used when the table first loads, when its
// filters change, and when it's refreshed after a change to its data.
//
// If startAtDocId is given, the page starts at that document instead of at the
// beginning, so a specific row can be shown. It falls back to the beginning if
// the document doesn't exist.
export async function refreshData<T>(
  collectionString: string,
  converter: FirestoreDataConverter<T>,
  filterConstraints: QueryFilterConstraint[],
  itemsPerPage: number,
  orderByString: string,
  orderByDirection: 'asc' | 'desc' = 'asc',
  startAtDocId?: string,
) {
  const cursorConstraints: QueryNonFilterConstraint[] = [];

  if (startAtDocId) {
    const startAtDoc = await getDoc(doc(db, collectionString, startAtDocId));

    if (startAtDoc.exists()) {
      cursorConstraints.push(startAt(startAtDoc));
    }
  }

  const docs = (await getDocs(query(
    collection(db, collectionString)
      .withConverter(converter),
    and(...filterConstraints),
    limit(itemsPerPage + 1),
    orderBy(orderByString, orderByDirection),
    ...cursorConstraints,
  ))).docs;
  const nextPageExists = docs.length > itemsPerPage;

  if (nextPageExists) {
    docs.pop();
  }

  return {
    data: docs.map(doc => ({ ...doc.data(), docId: doc.id })),
    endDoc: docs.at(-1),
    nextPageExists,
    startDoc: docs[0],
  };
}
