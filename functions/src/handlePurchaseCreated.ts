import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';

const db = getFirestore();

// Batch dates follow the business's local day, not UTC.
const BUSINESS_TIME_ZONE = 'Asia/Manila';

// Assigns the next sequential purchaseNumber and a batch number
// (BATCH-YYYYMMDD-NNN) to a newly created purchase.
//
// counts/purchases.count holds the next purchase number to assign.
// counts/batches-YYYYMMDD.count holds the next batch index for that day.
export const handlePurchaseCreated = onDocumentCreated(`${collections.purchases}/{purchaseId}`, async event => {
  const purchaseRef = event.data!.ref;
  const purchaseCountRef = db.collection('counts').doc(collections.purchases);

  const dateStr = getBusinessDateString(new Date());
  const batchCountRef = db.collection('counts').doc(`batches-${dateStr}`);

  await db.runTransaction(async transaction => {
    const [purchaseSnap, purchaseCountSnap, batchCountSnap] = await Promise.all([
      transaction.get(purchaseRef),
      transaction.get(purchaseCountRef),
      transaction.get(batchCountRef),
    ]);

    if (!purchaseSnap.exists) {
      return;
    }

    // Functions can be delivered more than once, so only assign what is
    // still missing. An unassigned purchase has purchaseNumber 0 and an
    // empty batchNumber.
    const purchase = purchaseSnap.data()!;
    const needsPurchaseNumber = !(purchase.purchaseNumber > 0);
    const needsBatchNumber = !purchase.batchNumber;

    const updates: { batchNumber?: string; purchaseNumber?: number } = {};

    if (needsPurchaseNumber) {
      const count: number = purchaseCountSnap.exists ? purchaseCountSnap.data()!.count : 1;

      updates.purchaseNumber = count;
      transaction.set(purchaseCountRef, { count: count + 1 });
    }

    if (needsBatchNumber) {
      const count: number = batchCountSnap.exists ? batchCountSnap.data()!.count : 1;

      updates.batchNumber = `BATCH-${dateStr}-${String(count).padStart(3, '0')}`;
      transaction.set(batchCountRef, { count: count + 1 });
    }

    if (Object.keys(updates).length > 0) {
      transaction.update(purchaseRef, updates);
    }
  });
});

// YYYYMMDD in the business time zone.
function getBusinessDateString(date: Date) {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIME_ZONE })
    .format(date)
    .replace(/-/g, '');
}
