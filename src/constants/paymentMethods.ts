import type { Order } from 'shared/interfaces/firestore-collections';

export type PaymentMethod = NonNullable<Order['paymentMethod']>;

// No payment provider is connected yet, so a cashless order could never be
// paid. Customers can't choose it until one is.
export const IS_CASHLESS_AVAILABLE = false;
