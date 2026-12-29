import type { Order } from 'shared/interfaces/firestore-collections';

export const ACTIVE_ORDERS_TABS = ['To Confirm', 'To Deliver', 'Out for Delivery', 'Reserved'] as const;

export type ActiveOrdersTab = (typeof ACTIVE_ORDERS_TABS)[number];

// Which tab an active order is listed in, based on what it's waiting for
export function getActiveOrdersTab(order: Order): ActiveOrdersTab {
  if (order.status === 'Confirmed') {
    return 'To Deliver';
  } else if (order.status === 'Out for delivery') {
    return 'Out for Delivery';
  } else if (order.status === 'Reserved' && !order.paymentMethod) {
    // Still waiting on the customer to choose a payment method
    return 'Reserved';
  }

  return 'To Confirm';
}
