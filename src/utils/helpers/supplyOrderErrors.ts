import type { SupplyOrderError } from 'shared/interfaces';
import type { SupplyOrder } from 'shared/interfaces/firestore-collections';

import { isItemRemoved, roundKg } from 'shared/helpers';

import { formatPeso } from './formatting';

type SupplyOrderStatus = 'Done' | 'Error flagged' | 'Ready' | 'Removed' | 'To confirm' | 'Waiting for delivery';

// What's wrong with the item, ex. "8 of 10 kg received"
export function describeError({ ordered, received, type }: SupplyOrderError) {
  switch (type) {
    case 'Incorrect price':
      return `Charged ${formatPeso(received.priceCost)}/kg instead of ${formatPeso(ordered.priceCost)}/kg.`;
    case 'Incorrect product':
      return `${received.quantity} kg of ${received.productName} received instead of ${ordered.productName}.`;
    case 'Incorrect quantity':
      return `${received.quantity} kg of ${ordered.quantity} kg received.`;
  }
}

// What the staff who received the item should do with it
export function getErrorInstruction(item: SupplyOrder['itemList'][number]) {
  const { ordered, received, resolution, type } = item.error;

  switch (resolution?.type) {
    case 'Keep as received': {
      const extraKg = roundKg(received.quantity - item.quantity);

      return 'Confirm this item as-is.' +
        (extraKg > 0 ? ` Return the extra ${extraKg} kg.` : '');
    }
    case 'Removed from order':
      return received.quantity > 0 ?
        `Return the ${received.quantity} kg of ${received.productName} that was received.` :
        'Nothing was received, so there\'s nothing to return.';
    case 'Wait for delivery':
      return type === 'Incorrect product' ?
        `Return the ${received.productName}, then confirm this item once the ${ordered.productName} arrives.` :
        `Confirm this item once the remaining ${roundKg(ordered.quantity - received.quantity)} kg arrives.`;
    default:
      return 'Keep this item aside until the error is resolved.';
  }
}

// What an order needs next. What the receiving staff can act on comes before
// what they're waiting for.
export function getSupplyOrderStatus({ isPreCut, isYielded, itemList }: SupplyOrder): SupplyOrderStatus {
  const items = itemList.filter(item => !isItemRemoved(item));

  if (items.length === 0) {
    return 'Removed';
  }

  if (isPreCut ? items.some(item => item.isAddedToInventory) : isYielded) {
    return 'Done';
  }

  const unconfirmedItems = items.filter(item => !item.isConfirmed);

  if (unconfirmedItems.length === 0) {
    return 'Ready';
  }

  if (unconfirmedItems.some(({ error }) => !error || error.resolution?.type === 'Keep as received')) {
    return 'To confirm';
  }

  return unconfirmedItems.some(({ error }) => !error.resolution) ? 'Error flagged' : 'Waiting for delivery';
}
