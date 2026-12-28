import type { Order } from 'shared/interfaces/firestore-collections';

export type PaymentMethod = NonNullable<Order['paymentMethod']>;

// How each payment method is shown to customers
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash on delivery',
  cashless: 'Cashless',
};

// No payment provider is connected yet, so a cashless order could never be
// paid. Customers can't choose it until one is.
export const IS_CASHLESS_AVAILABLE = false;
