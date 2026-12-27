import type { Order, OrderData } from 'shared/interfaces/firestore-collections';

import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { db } from '../firebase/firebase';
import { useClientAuth } from './useClientAuth';

interface Options {
  // Leave the listener off until it's needed, e.g. until a tab is opened
  isEnabled?: boolean;
  // Loads this many at first, and this many more with each showMore(). Leave
  // it out to load every matching order.
  pageSize?: number;
}

// Keyed by what was queried, so results from an earlier query are never shown
type OrdersState = { error: Error | null; hasMore: boolean; key: string; orders: OrderData[]; };

// The signed-in customer's orders with the given statuses, newest first, kept
// live.
//
// With a page size, showMore() raises the listener's limit instead of fetching
// the next page separately. That re-reads the orders already shown, but keeps
// every loaded order live, so one that moves between status groups shows up
// in the right list without a refresh.
export function useMyOrders(statuses: readonly Order['status'][], { isEnabled = true, pageSize }: Options = {}) {
  const { user } = useClientAuth();
  const [pageCount, setPageCount] = useState(1);
  const [ordersState, setOrdersState] = useState<OrdersState>();

  const uid = user?.uid ?? null;
  const resultLimit = pageSize ? pageSize * pageCount : null;
  const key = `${uid}|${statuses.join(',')}|${resultLimit}`;

  useEffect(() => {
    if (!uid || !isEnabled) {
      return;
    }

    const constraints = [
      where('customerId', '==', uid),
      where('status', 'in', statuses),
      orderBy('createdAt', 'desc'),
      // One extra, to tell whether there's more to show
      ...(resultLimit ? [limit(resultLimit + 1)] : []),
    ];

    return onSnapshot(
      query(collection(db, collections.orders), ...constraints)
        .withConverter(getCollectionConverter<Order>()),
      snapshot => {
        const orders = snapshot.docs.map(doc => ({ ...doc.data(), docId: doc.id }));
        const hasMore = resultLimit !== null && orders.length > resultLimit;

        setOrdersState({
          error: null,
          hasMore,
          key,
          orders: hasMore ? orders.slice(0, resultLimit) : orders,
        });
      },
      error => {
        console.error('Failed to load orders:', error);
        setOrdersState({ error, hasMore: false, key, orders: [] });
      },
    );
    // key covers uid, statuses and resultLimit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isEnabled]);

  const current = ordersState?.key === key ? ordersState : undefined;

  // While more are loading, keep showing the earlier page instead of nothing
  const shown = current ?? (ordersState && ordersState.key.startsWith(`${uid}|${statuses.join(',')}|`) ? ordersState : undefined);

  return {
    error: current?.error ?? null,
    hasMore: current?.hasMore ?? false,
    // Only the first load. Showing more keeps the earlier orders on screen.
    isLoading: isEnabled && shown === undefined,
    isLoadingMore: isEnabled && !current && shown !== undefined,
    orders: shown?.orders ?? [],
    showMore: () => setPageCount(count => count + 1),
  };
}
