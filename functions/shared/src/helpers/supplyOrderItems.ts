import type { SupplyOrderError } from '../interfaces/SupplyOrderError.js';

// Whether an item was taken out of its supply order to resolve an error. It
// stays in the itemList as a record, but isn't paid for, confirmed or added to
// the inventory.
export function isItemRemoved(item: { error?: SupplyOrderError }) {
  return item.error?.resolution?.type === 'Removed from order';
}
