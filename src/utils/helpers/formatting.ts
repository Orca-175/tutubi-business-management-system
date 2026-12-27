import { BUSINESS_TIME_ZONE } from 'shared/helpers';

const dateFormat = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeZone: BUSINESS_TIME_ZONE,
});

const dateTimeFormat = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: BUSINESS_TIME_ZONE,
});

// e.g. "Dec 27, 2026", in the business's time zone so customers see the same
// dates as the shop
export function formatBusinessDate(millis: number) {
  return dateFormat.format(millis);
}

// e.g. "Dec 31, 2026, 12:00 AM", in the business's time zone
export function formatBusinessDateTime(millis: number) {
  return dateTimeFormat.format(millis);
}

// e.g. "PHP 1,234.5". Rounds to the centavo and drops trailing zeros, like the
// product cards.
export function formatPeso(amount: number) {
  return `PHP ${(Math.round(amount * 100) / 100).toLocaleString('en-PH')}`;
}
