import type { SupplyOrderError, SupplyOrderItemDetails } from 'shared/interfaces';
import type {
  Purchase,
  SupplyOrder,
  YieldEntry,
} from 'shared/interfaces/firestore-collections';

import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { isItemRemoved } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../converters/collectionConverter';
import { db } from '../firebase';

export type ErrorResolutionType = NonNullable<SupplyOrderError['resolution']>['type'];

interface Resolution {
  note: string;
  // What the business keeps and pays for. Only used by 'Keep as received'.
  priceCost: number;
  quantity: number;
  type: ErrorResolutionType;
}

type SupplyOrderItem = SupplyOrder['itemList'][number];

const roundMoney = (value: number) => Math.round(value * 100) / 100;

// An item can be flagged until it's confirmed. If it already has an error, that
// one has to be resolved first (ex. the replacement was wrong too).
export function canFlagItem(item: SupplyOrderItem) {
  return !item.isConfirmed && !isItemRemoved(item) && (!item.error || !!item.error.resolution);
}

// Only an item's last error can be resolved, or have its resolution changed,
// and only until the item is confirmed or its order is processed
export function canResolveError(purchase: Purchase, supplyOrder: SupplyOrder, errorIndex: number) {
  const { itemIndex } = purchase.errorList[errorIndex];

  return purchase.errorList.findLastIndex(error => error.itemIndex === itemIndex) === errorIndex
    && !supplyOrder.itemList[itemIndex].isConfirmed
    && !supplyOrder.isYielded
    && !supplyOrder.itemList.some(item => item.isAddedToInventory);
}

// Flags an item that didn't arrive as ordered. The item's error and the
// purchase's errorList are written together so they can't fall out of sync.
export async function flagItemError(
  supplyOrderId: string,
  itemIndex: number,
  { received, type }: Pick<SupplyOrderError, 'received' | 'type'>,
) {
  const { purchaseRef, supplyOrderRef } = getRefs(supplyOrderId);

  await runTransaction(db, async transaction => {
    const [supplyOrderSnap, purchaseSnap] = await Promise.all([
      transaction.get(supplyOrderRef),
      transaction.get(purchaseRef),
    ]);

    if (!supplyOrderSnap.exists() || !purchaseSnap.exists()) {
      throw new Error('The supply order or its purchase no longer exists.');
    }

    const { itemList } = supplyOrderSnap.data();
    const item = itemList[itemIndex];

    if (!canFlagItem(item)) {
      throw new Error('The item can no longer be flagged. It was changed since you opened it.');
    }

    const error: SupplyOrderError = {
      // A second error is still compared to what was ordered at first
      ordered: item.error?.ordered ?? {
        priceCost: item.priceCost,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
      },
      received,
      resolution: null,
      type,
    };

    transaction.update(supplyOrderRef, {
      itemList: itemList.with(itemIndex, { ...item, error }),
    });

    transaction.update(purchaseRef, {
      errorList: [...purchaseSnap.data().errorList, { ...error, itemIndex }],
    });
  });
}

export function getAvailableResolutions(error: SupplyOrderError): ErrorResolutionType[] {
  const { ordered, received, type } = error;
  const resolutions: ErrorResolutionType[] = [];

  // Nothing to keep if nothing arrived, or if it isn't one of our products
  if (received.productId !== '' && received.quantity > 0) {
    resolutions.push('Keep as received');
  }

  if (
    type === 'Incorrect product' ||
    (type === 'Incorrect quantity' && received.quantity < ordered.quantity)
  ) {
    resolutions.push('Wait for delivery');
  }

  return [...resolutions, 'Removed from order'];
}

// Records what was agreed with the supplier. The item is changed to match on
// both the supply order, which goes into the inventory, and the purchase.
export async function resolveItemError(
  purchaseId: string,
  errorIndex: number,
  { note, priceCost, quantity, type }: Resolution,
) {
  const { purchaseRef, supplyOrderRef, yieldEntryRef } = getRefs(purchaseId);

  await runTransaction(db, async transaction => {
    const [purchaseSnap, supplyOrderSnap, yieldEntrySnap] = await Promise.all([
      transaction.get(purchaseRef),
      transaction.get(supplyOrderRef),
      transaction.get(yieldEntryRef),
    ]);

    if (!purchaseSnap.exists() || !supplyOrderSnap.exists()) {
      throw new Error('The purchase or its supply order no longer exists.');
    }

    const purchase = purchaseSnap.data();
    const supplyOrder = supplyOrderSnap.data();
    const { itemIndex, ...error } = purchase.errorList[errorIndex];

    // A yield entry's cost and quantity come from the order's items, so they
    // can't change once it exists
    if (yieldEntrySnap.exists() || !canResolveError(purchase, supplyOrder, errorIndex)) {
      throw new Error('The resolution can no longer be changed, since the item was already processed.');
    }

    if (!getAvailableResolutions(error).includes(type)) {
      throw new Error('This resolution isn\'t available for the error.');
    }

    if (type === 'Keep as received') {
      if (!(quantity > 0) || quantity > error.received.quantity) {
        throw new Error(`The quantity to keep must be above 0, up to the ${error.received.quantity} kg received.`);
      }

      if (!(priceCost > 0)) {
        throw new Error('The price must be above 0.');
      }
    }

    // Always starts from what was ordered, so changing a resolution undoes
    // what the previous one did
    const details: SupplyOrderItemDetails = type === 'Keep as received' ?
      { ...error.received, priceCost, quantity } :
      error.ordered;

    const changes = { ...details, total: roundMoney(details.priceCost * details.quantity) };
    const resolvedError: SupplyOrderError = {
      ...error,
      resolution: { note, resolvedAt: Timestamp.now(), type },
    };

    const itemList = supplyOrder.itemList.with(itemIndex, {
      ...supplyOrder.itemList[itemIndex],
      ...changes,
      error: resolvedError,
    });

    const total = roundMoney(itemList.reduce(
      (sum, item) => isItemRemoved(item) ? sum : sum + item.total,
      0,
    ));

    transaction.update(supplyOrderRef, { itemList, total });

    transaction.update(purchaseRef, {
      errorList: purchase.errorList.with(errorIndex, { ...resolvedError, itemIndex }),
      itemList: purchase.itemList.with(itemIndex, { ...purchase.itemList[itemIndex], ...changes }),
      total,
    });
  });
}

// A purchase, its supply order and its yield entry all share the same docId
function getRefs(purchaseId: string) {
  return {
    purchaseRef: doc(db, collections.purchases, purchaseId)
      .withConverter(getCollectionConverter<Purchase>()),
    supplyOrderRef: doc(db, collections.supplyOrders, purchaseId)
      .withConverter(getCollectionConverter<SupplyOrder>()),
    yieldEntryRef: doc(db, collections.yield, purchaseId)
      .withConverter(getCollectionConverter<YieldEntry>()),
  };
}
