import type { Order } from '../firestore-collections.js';

// Orders the customer is still waiting on, or that still need something from
// them. My Orders loads all of these at once, since there are only ever a few.
export const ACTIVE_ORDER_STATUSES = [
  'New',
  'Confirmed',
  'Out for delivery',
  'Reserved',
] as const satisfies readonly Order['status'][];

// Finished orders. These keep growing, so My Orders loads them a page at a
// time.
export const PAST_ORDER_STATUSES = [
  'Received',
  'Cancelled',
] as const satisfies readonly Order['status'][];

// Fails to compile if a status is added to Order without being put in one of
// the groups above, so no order can fall outside both
type GroupedStatus = (typeof ACTIVE_ORDER_STATUSES)[number] | (typeof PAST_ORDER_STATUSES)[number];
const _everyStatusIsGrouped: Exclude<Order['status'], GroupedStatus> extends never ? true : never = true;
