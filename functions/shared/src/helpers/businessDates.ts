// Dates follow the business's local day, not UTC.
export const BUSINESS_TIME_ZONE = 'Asia/Manila';

// The Philippines has no daylight saving time, so Manila is always UTC+8
const BUSINESS_UTC_OFFSET_MS = 8 * 60 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

// Midnight in Manila at the start of the day that is daysLater days after the
// day millis falls on, in milliseconds since the epoch
export function getBusinessDayStartMillis(millis: number, daysLater = 0) {
  const localDayStartMillis = Math.floor((millis + BUSINESS_UTC_OFFSET_MS) / DAY_MS) * DAY_MS;

  return localDayStartMillis + daysLater * DAY_MS - BUSINESS_UTC_OFFSET_MS;
}

// When a batch added to the inventory at addedAtMillis expires: midnight at
// the start of the day shelfLife days after the day it was added. A batch
// added on Dec 21 with a shelf life of 10 days expires at the start of Dec 31,
// so it can't be sold on Dec 31.
//
// Every batch expires at midnight, so the daily scheduled function can mark
// them as expired, and the cutoffs in placeOrder change only at midnight.
export function getExpiresAtMillis(addedAtMillis: number, shelfLife: number) {
  return getBusinessDayStartMillis(addedAtMillis, shelfLife);
}
