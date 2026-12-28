import type { Cart } from 'shared/interfaces/firestore-collections';

import { deleteField, doc, FieldPath, increment, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { db } from '../firebase/firebase';
import { useClientAuth } from './useClientAuth';

// Keyed by uid so a cart from a previous account is never shown
type CartState = { items: Cart['items']; uid: string; };

const NO_ITEMS: Cart['items'] = {};

// The signed-in customer's cart, kept live, with actions to change it. Signed-
// out visitors and staff accounts have no cart: items is empty and the actions
// throw.
//
// The security rules don't check items, so neither should the cart's readers
// trust them. placeOrder checks everything again at checkout.
export function useCart() {
  const { isAdmin, isLoading: isAuthLoading, user } = useClientAuth();
  const [cartState, setCartState] = useState<CartState>();

  const uid = user && !isAdmin ? user.uid : null;

  useEffect(() => {
    if (!uid) {
      return;
    }

    return onSnapshot(
      doc(db, collections.carts, uid),
      docSnap => {
        // Estimate pending server timestamps so new items can be sorted by
        // addedAt straight away
        const cart = docSnap.data({ serverTimestamps: 'estimate' }) as Cart | undefined;

        setCartState({ items: cart?.items ?? {}, uid });
      },
      error => {
        console.error('Failed to load the cart:', error);
        setCartState({ items: {}, uid });
      },
    );
  }, [uid]);

  const isLoading = isAuthLoading || (uid !== null && cartState?.uid !== uid);
  const items = uid !== null && cartState?.uid === uid ? cartState.items : NO_ITEMS;

  function getCartRef() {
    if (!uid) {
      throw new Error('Only signed-in customers have a cart.');
    }

    return doc(db, collections.carts, uid);
  }

  // Adds to the quantity already in the cart, or adds the product if it isn't
  // there yet. Quantities are in kg.
  async function addItem(productId: string, quantity: number) {
    const cartRef = getCartRef();

    if (productId in items) {
      await updateDoc(
        cartRef,
        new FieldPath('items', productId, 'quantity'), increment(quantity),
        'updatedAt', serverTimestamp(),
      );
    } else {
      // Merging creates the cart if this is the customer's first item
      await setDoc(cartRef, {
        items: { [productId]: { addedAt: serverTimestamp(), quantity } },
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
  }

  async function setItemQuantity(productId: string, quantity: number) {
    await updateDoc(
      getCartRef(),
      new FieldPath('items', productId, 'quantity'), quantity,
      'updatedAt', serverTimestamp(),
    );
  }

  async function removeItem(productId: string) {
    await updateDoc(
      getCartRef(),
      new FieldPath('items', productId), deleteField(),
      'updatedAt', serverTimestamp(),
    );
  }

  // In one write, e.g. to take out what was just ordered
  async function removeItems(productIds: string[]) {
    if (productIds.length === 0) {
      return;
    }

    const fieldsAndValues = productIds.flatMap(productId => [new FieldPath('items', productId), deleteField()]);

    await updateDoc(getCartRef(), 'updatedAt', serverTimestamp(), ...fieldsAndValues);
  }

  async function clearCart() {
    await setDoc(getCartRef(), { items: {}, updatedAt: serverTimestamp() });
  }

  return { addItem, clearCart, isLoading, items, removeItem, removeItems, setItemQuantity };
}
