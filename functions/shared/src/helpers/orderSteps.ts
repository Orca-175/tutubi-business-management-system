import type { Order } from '../firestore-collections.js';

// The steps the business can take on an order. The Firestore rules allow
// admins the same ones, so a change here has to be made there too.
export type OrderStep = 'cancel' | 'confirm' | 'markReceived' | 'sendOut';

const orderSteps: Record<OrderStep, { from: readonly Order['status'][]; to: Order['status']; }> = {
  // An order that's out can still be cancelled, in case the delivery fails
  cancel: { from: ['New', 'Reserved', 'Confirmed', 'Out for delivery'], to: 'Cancelled' },
  confirm: { from: ['New', 'Reserved'], to: 'Confirmed' },
  markReceived: { from: ['Out for delivery'], to: 'Received' },
  sendOut: { from: ['Confirmed'], to: 'Out for delivery' },
};

type StepFields = Pick<Order, 'paymentMethod' | 'paymentStatus' | 'status'>;

// The fields a step changes. Customers always pay on delivery at the latest,
// so a received order is always paid. handleOrderWrites then moves the stock
// and records the sale.
export function getOrderStepChanges(step: OrderStep): Partial<Order> {
  const status = orderSteps[step].to;

  return step === 'markReceived' ? { paymentStatus: 'Paid', status } : { status };
}

export function isOrderStepAllowed(order: StepFields, step: OrderStep): boolean {
  if (!orderSteps[step].from.includes(order.status)) {
    return false;
  }

  // TODO: Paid orders would need a refund, which isn't supported yet
  if (step === 'cancel') {
    return order.paymentStatus === 'Unpaid';
  }

  // Cash is collected on delivery, but cashless orders are paid up front. A
  // reservation without a payment method is still waiting on the customer.
  return order.paymentMethod === 'Cash on delivery' ||
    (order.paymentMethod === 'Cashless' && order.paymentStatus === 'Paid');
}
