import type { Dispatch, SetStateAction } from 'react';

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
  QueryDocumentSnapshot,
  type QueryFilterConstraint,
  type QueryNonFilterConstraint,
  startAt,
} from 'firebase/firestore';

import { db } from '../firebase';

// Initializes the data of a table page on first mount. Should only be called when isLoading is true
// in the component
//
// If startAtDocId is given, the first page starts at that document instead of
// at the beginning, so a specific row can be shown (ex. when coming from
// another tab). It falls back to the beginning if the document doesn't exist.
export async function getInitialData<T>(
  collectionString: string,
  converter: FirestoreDataConverter<T>,
  itemsPerPage: number,
  orderByString: string = 'createdAt',
  orderByDirection: 'asc' | 'desc' = 'asc',
  setData: Dispatch<SetStateAction<(T & { docId: string })[]>>,
  setIsLoading: Dispatch<SetStateAction<boolean>>,
  initPagination: (
    startDoc: QueryDocumentSnapshot,
    endDoc: QueryDocumentSnapshot,
    nextPageExists: boolean,
  ) => void,
  startAtDocId?: string,
  filterConstraints: QueryFilterConstraint[] = [],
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

  const data = docs.map(doc => ({ ...doc.data(), docId: doc.id}));

  setData(data);
  setIsLoading(false);
  initPagination(docs[0], docs.at(-1), nextPageExists);
}

