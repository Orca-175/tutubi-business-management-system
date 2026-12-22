import type { InventorySummary, Product, ProductData } from 'shared/interfaces/firestore-collections';

import { collection, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { db } from '../firebase/firebase';

export interface StorefrontProduct extends ProductData {
  // kg a customer can order now, from the product's inventory summary
  orderableQuantity: number;

  // kg a customer can reserve now
  reservableQuantity: number;
}

// Listens to the products and their inventory summaries, so prices and stock
// stay up to date while the customer is browsing. Both collections are small,
// so they're read whole and searched and filtered in the component.
export function useStorefrontProducts() {
  const [products, setProducts] = useState<null | ProductData[]>(null);
  const [summaries, setSummaries] = useState<Map<string, InventorySummary> | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const unsubscribeProducts = onSnapshot(
      collection(db, collections.products).withConverter(getCollectionConverter<Product>()),
      snapshot => setProducts(snapshot.docs.map(doc => ({ ...doc.data(), docId: doc.id }))),
      setError,
    );

    // A summary's document ID is its product's document ID
    const unsubscribeSummaries = onSnapshot(
      collection(db, collections.inventorySummaries).withConverter(getCollectionConverter<InventorySummary>()),
      snapshot => setSummaries(new Map(snapshot.docs.map(doc => [doc.id, doc.data()]))),
      setError,
    );

    return () => {
      unsubscribeProducts();
      unsubscribeSummaries();
    };
  }, []);

  const isLoading = !error && (products === null || summaries === null);

  const storefrontProducts: StorefrontProduct[] = (products ?? [])
    // Products added before categories existed can't be shown properly
    .filter(product => product.category)
    .map(product => {
      const summary = summaries?.get(product.docId);

      // No summary means the product has never had stock. A summary from
      // before these fields were added gets them at its next recalculation.
      return {
        ...product,
        orderableQuantity: summary?.totalOrderableQuantity ?? 0,
        reservableQuantity: summary?.totalReservableQuantity ?? 0,
      };
    });

  return { error, isLoading, products: storefrontProducts };
}
