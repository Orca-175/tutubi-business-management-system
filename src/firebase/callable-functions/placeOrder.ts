import type { Shortage } from 'shared/interfaces';
import type { Order } from 'shared/interfaces/firestore-collections';

import { FunctionsError, httpsCallable } from 'firebase/functions';

import { functions } from '../firebase';

export interface PlaceOrderArguments {
  isReservation: boolean;
  items: { productId: string; quantity: number; }[];
  // Required for regular orders. Reservations choose one later, from My Orders.
  paymentMethod?: Order['paymentMethod'];
}

// The products that were short, if placeOrder failed because of stock.
// Null for any other error.
export function getShortages(error: unknown): null | Shortage[] {
  if (!(error instanceof FunctionsError) || error.code !== 'functions/failed-precondition') {
    return null;
  }

  const details = error.details as undefined | { shortages?: Shortage[]; };
  return Array.isArray(details?.shortages) ? details.shortages : null;
}

// Places an order for the signed-in customer. Prices and stock are worked out
// by the function, so the order can't be tampered with. Returns the new
// order's document ID.
export async function placeOrder(args: PlaceOrderArguments): Promise<string> {
  const placeOrderCallable = httpsCallable<PlaceOrderArguments, { orderId: string; }>(functions, 'placeOrder');

  const { data } = await placeOrderCallable(args);
  return data.orderId;
}
