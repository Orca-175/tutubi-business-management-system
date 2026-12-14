import type { Purchase, SupplyOrder } from 'shared/interfaces/firestore-collections';

import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentUpdated } from 'firebase-functions/firestore';
import { collections } from 'shared/interfaces/firestore-collection-strings';

const db = getFirestore();

// Creates a supply order from a purchase when the purchase is confirmed.
//
// The supply order uses the purchase's docId as its own docId. This links
// the two documents, and it keeps a redelivered event from creating a
// duplicate, since create() fails if the document already exists.
export const handlePurchaseConfirmed = onDocumentUpdated(`${collections.purchases}/{purchaseId}`, async event => {
  const before = event.data?.before.data() as Purchase | undefined;
  const after = event.data?.after.data() as Purchase | undefined;

  if (!before || !after) {
    return;
  }

  // Only react to the change from unconfirmed to confirmed
  if (before.isConfirmed || !after.isConfirmed) {
    return;
  }

  const supplyOrder: Omit<SupplyOrder, 'createdAt'> & { createdAt: FieldValue } = {
    batchNumber: after.batchNumber,
    createdAt: FieldValue.serverTimestamp(),
    isPreCut: after.isPreCut,
    isYielded: false,
    itemList: after.itemList.map(item => ({
      confirmedAt: null,
      isAddedToInventory: false,
      isConfirmed: false,
      priceCost: item.priceCost,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      total: item.total,
    })),
    orderedAt: after.createdAt,
    purchaseNumber: after.purchaseNumber,
    supplierId: after.supplierId,
    supplierName: after.supplierName,
    total: after.total,
  };

  try {
    await db
      .collection(collections.supplyOrders)
      .doc(event.params.purchaseId)
      .create(supplyOrder);
  } catch (error) {
    // ALREADY_EXISTS means this event was already handled
    if ((error as { code?: number }).code === 6) {
      logger.info(`Supply order for purchase ${event.params.purchaseId} already exists.`);
      return;
    }

    throw error;
  }
});
