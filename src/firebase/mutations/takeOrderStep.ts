import type { Order, OrderData } from 'shared/interfaces/firestore-collections';

import { FirebaseError } from 'firebase/app';
import { doc, runTransaction } from 'firebase/firestore';
import { getOrderStepChanges, isOrderStepAllowed, type OrderStep } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../converters/collectionConverter';
import { db } from '../firebase';

// The order isn't in the state the user saw when they chose the step
export class OrderChangedError extends Error {
  constructor() {
    super('This order has changed since you opened it. Please check it and try again.');
    this.name = 'OrderChangedError';
  }
}

// Moves an order to its next step. Pass the order as it's shown to the user:
// if the customer or another employee has changed it since, nothing is written
// and an OrderChangedError is thrown.
export async function takeOrderStep(shownOrder: OrderData, step: OrderStep) {
  const orderRef = doc(db, collections.orders, shownOrder.docId)
    .withConverter(getCollectionConverter<Order>());

  try {
    await runTransaction(db, async transaction => {
      const order = (await transaction.get(orderRef)).data();

      if (
        !order ||
        order.status !== shownOrder.status ||
        order.paymentMethod !== shownOrder.paymentMethod ||
        order.paymentStatus !== shownOrder.paymentStatus ||
        !isOrderStepAllowed(order, step)
      ) {
        throw new OrderChangedError();
      }

      transaction.update(orderRef, getOrderStepChanges(step));
    });
  } catch (error) {
    // If the order changes between the read and the write, the rules can
    // refuse the step before the transaction gets to retry
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      throw new OrderChangedError();
    }

    throw error;
  }
}
