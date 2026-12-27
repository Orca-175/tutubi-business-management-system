import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';

const db = getFirestore();

// Assigns the next sequential orderNumber to a newly created order, the same
// way handlePurchaseCreated numbers purchases.
//
// counts/orders.count holds the next order number to assign. The counter and
// the order are updated in one transaction, so two orders created at the same
// time can't get the same number.
//
// Numbering here instead of in placeOrder keeps placeOrder's transaction from
// reading the counter, which every order would contend on. It also numbers
// orders written any other way, such as by staff.
export const handleOrderCreated = onDocumentCreated(`${collections.orders}/{orderId}`, async event => {
  const orderRef = event.data!.ref;
  const orderCountRef = db.collection('counts').doc(collections.orders);

  await db.runTransaction(async transaction => {
    const [orderSnap, orderCountSnap] = await Promise.all([
      transaction.get(orderRef),
      transaction.get(orderCountRef),
    ]);

    // Functions can be delivered more than once, so an order that already has
    // a number keeps it. Unnumbered orders have orderNumber 0, or no field if
    // they were written some other way.
    if (!orderSnap.exists || orderSnap.data()!.orderNumber > 0) {
      return;
    }

    const count: number = orderCountSnap.exists ? orderCountSnap.data()!.count : 1;

    transaction.update(orderRef, { orderNumber: count });
    transaction.set(orderCountRef, { count: count + 1 });
  });
});
