import type { InventoryEntry } from '../interfaces/firestore-collections/InventoryEntry.js';

import { getBusinessDayStartMillis } from './businessDates.js';

// The rules for which stock customers can order, shared by placeOrder and the
// inventory summaries so that the homepage never shows more than placeOrder
// will sell.

// Quantities can be ordered in multiples of this many kg
export const QUANTITY_STEP_KG = 0.5;

// Days a reservation is held before unreserveOrders cancels it
export const UNRESERVE_DAYS = 5;

// Batches with this many days or fewer left before expiring aren't sold, which
// leaves time to deliver the order and for the customer to use it. Counted
// from the end of the hold for reservations. Storefront sales don't follow
// this, since the meat is used right away.
export const EXPIRY_CUTOFF_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

type BatchQuantities = Pick<InventoryEntry, 'currentQuantity' | 'outgoingQuantity' | 'reservedQuantity'>;

// Quantity of a batch not yet promised to an order
export function getAvailableKg(batch: BatchQuantities) {
  return roundKg(batch.currentQuantity - batch.outgoingQuantity - batch.reservedQuantity);
}

// Total available quantity of the batches, rounded down to a quantity that
// can be ordered
export function getOrderableKg(batches: BatchQuantities[]) {
  const total = roundKg(batches.reduce(
    (sum, batch) => sum + Math.max(0, getAvailableKg(batch)),
    0,
  ));

  return Math.floor(total / QUANTITY_STEP_KG) * QUANTITY_STEP_KG;
}

// A batch can be ordered if it expires after this time. Expiry dates fall on
// midnight, so a batch stops being orderable at midnight too.
export function getOrderCutoffMillis(nowMillis: number) {
  return nowMillis + EXPIRY_CUTOFF_DAYS * DAY_MS;
}

// A reservation may only be followed through on its last day, so its batches
// need to last through the hold as well
export function getReservationCutoffMillis(nowMillis: number) {
  return getOrderCutoffMillis(nowMillis) + UNRESERVE_DAYS * DAY_MS;
}

// When a reservation placed at placedAtMillis stops being held: midnight at
// the start of the day UNRESERVE_DAYS days after the day it was placed. A
// reservation placed any time on Dec 22 can be followed through until the end
// of Dec 26, and unreserveOrders cancels it at midnight on Dec 27.
//
// Rounding down keeps the hold within UNRESERVE_DAYS of placing it, so the
// batches picked with getReservationCutoffMillis still have more than
// EXPIRY_CUTOFF_DAYS left when it ends.
export function getUnreserveAtMillis(placedAtMillis: number) {
  return getBusinessDayStartMillis(placedAtMillis, UNRESERVE_DAYS);
}

// Rounds to the gram, so splitting quantities doesn't leave floating point
// remainders like 0.30000000000000004
// Whether a quantity can be ordered: a positive number of kg in steps of
// QUANTITY_STEP_KG. Takes unknown so it can check data from clients and carts.
export function isValidQuantityKg(quantity: unknown): quantity is number {
  return typeof quantity === 'number'
    && quantity > 0
    && Number.isInteger(quantity / QUANTITY_STEP_KG);
}

export function roundKg(kg: number) {
  return Math.round(kg * 1000) / 1000;
}
