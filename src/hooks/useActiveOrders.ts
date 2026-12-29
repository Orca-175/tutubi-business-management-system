import type { Order, OrderData } from 'shared/interfaces/firestore-collections';

import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ACTIVE_ORDER_STATUSES } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { db } from '../firebase/firebase';

// Every customer's active orders, oldest first since those have waited the
// longest. Kept live, so new orders and customers' changes show up on their
// own. There are only ever a few at a time, so they're all loaded at once.
export function useActiveOrders() {
  const [orders, setOrders] = useState<null | OrderData[]>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => onSnapshot(
    query(
      collection(db, collections.orders).withConverter(getCollectionConverter<Order>()),
      where('status', 'in', ACTIVE_ORDER_STATUSES),
    ),
    snapshot => {
      setOrders(
        snapshot.docs
          .map(doc => ({ ...doc.data(), docId: doc.id }))
          .sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis()),
      );
      setError(null);
    },
    error => {
      console.error('Failed to load active orders:', error);
      setError(error);
    },
  ), []);

  return {
    error,
    isLoading: orders === null && error === null,
    orders: orders ?? [],
  };
}
