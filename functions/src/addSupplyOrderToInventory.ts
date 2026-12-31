import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { getExpiresAtMillis, isItemRemoved } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';
import { InventoryEntry, Product, SupplyOrder } from 'shared/interfaces/firestore-collections';

const db = getFirestore();

interface Arguments {
  supplyOrderId: string;
}

// Creates an inventory entry for every item of a confirmed pre-cut supply
// order and marks the items as added, in one transaction so the order can't
// be added twice. writeInventorySummaries then updates each product's summary.
//
// Non-pre-cut orders are added through their yield entry instead.
export const addSupplyOrderToInventory = onCall<Arguments>(async request => {
  if (request.auth?.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Only admins can add supply orders to the inventory.');
  }

  const { supplyOrderId } = request.data;

  if (typeof supplyOrderId !== 'string' || supplyOrderId === '') {
    throw new HttpsError('invalid-argument', 'A supply order ID is required.');
  }

  const supplyOrderRef = db.collection(collections.supplyOrders).doc(supplyOrderId);

  await db.runTransaction(async transaction => {
    const supplyOrderSnap = await transaction.get(supplyOrderRef);

    if (!supplyOrderSnap.exists) {
      throw new HttpsError('not-found', 'Supply order no longer exists.');
    }

    const supplyOrder = supplyOrderSnap.data() as SupplyOrder;

    if (!supplyOrder.isPreCut) {
      throw new HttpsError('failed-precondition', 'Non-pre-cut orders go through Yield first.');
    }

    // Items removed because of an error never go into the inventory
    const itemsToAdd = supplyOrder.itemList.filter(item => !isItemRemoved(item));

    if (itemsToAdd.length === 0) {
      throw new HttpsError('failed-precondition', 'Every item was removed from the order.');
    }

    // Items with unresolved errors can't be confirmed, so this also covers them
    if (itemsToAdd.some(item => !item.isConfirmed)) {
      throw new HttpsError('failed-precondition', 'Every item in the order must be confirmed first.');
    }

    if (supplyOrder.itemList.some(item => item.isAddedToInventory)) {
      throw new HttpsError('failed-precondition', 'The order is already in the inventory.');
    }

    // Transactions require every read to happen before any write
    const productSnaps = await Promise.all(itemsToAdd.map(item =>
      transaction.get(db.collection(collections.products).doc(item.productId)),
    ));

    const createdAt = Timestamp.now();

    for (const [index, item] of itemsToAdd.entries()) {
      const productSnap = productSnaps[index];

      if (!productSnap.exists) {
        throw new HttpsError('not-found', `${item.productName} no longer exists as a product.`);
      }

      // The product may have been renamed since, so its current name is used
      const { name, shelfLife } = productSnap.data() as Product;

      // Shelf life counts from the day the stock is added to the inventory
      const expiresAt = Timestamp.fromMillis(getExpiresAtMillis(createdAt.toMillis(), shelfLife));

      const inventoryEntry: InventoryEntry = {
        batchNumber: supplyOrder.batchNumber,
        createdAt,
        currentQuantity: item.quantity,
        expiresAt,
        outgoingQuantity: 0,
        priceCost: item.priceCost,
        productId: item.productId,
        productName: name,
        reservedQuantity: 0,
        shelfLife,
        status: 'Active',
        supplierId: supplyOrder.supplierId,
        supplierName: supplyOrder.supplierName,
      };

      transaction.create(db.collection(collections.inventory).doc(), inventoryEntry);
    }

    transaction.update(supplyOrderRef, {
      itemList: supplyOrder.itemList.map(item => ({
        ...item,
        isAddedToInventory: !isItemRemoved(item),
      })),
    } satisfies Partial<SupplyOrder>);
  });
});
