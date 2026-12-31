import type { SupplyOrderError } from '../SupplyOrderError.js';
import type { TimestampBridge } from '../TimestampBridge.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface SupplyOrder extends FirestoreDocument {
  batchNumber: string;
  isPreCut: boolean;

  // Whether a non-pre-cut order has been processed in the Yield tab
  isYielded: boolean;

  // For non-pre-cut supply orders, productId and productName hold the id and
  // name of a raw material from shared/raw-materials instead of a product
  itemList: {
    // When the item was confirmed to have arrived correct, which is its
    // delivery date. Null until confirmed.
    confirmedAt: null | TimestampBridge;

    // The item's latest error. Earlier ones are kept in the purchase's
    // errorList.
    error?: SupplyOrderError;

    isAddedToInventory: boolean;
    isConfirmed: boolean;
    priceCost: number;
    productId: string;
    productName: string;
    quantity: number;
    total: number;
  }[]
  orderedAt: TimestampBridge;
  purchaseNumber: number;
  supplierId: string;
  supplierName: string; // Business name
  total: number;
}

export interface SupplyOrderData extends SupplyOrder {
  docId: string;
}

