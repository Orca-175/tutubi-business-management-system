import type { TimestampBridge } from '../TimestampBridge.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface SupplyOrder extends FirestoreDocument {
  batchNumber: string;
  isPreCut: boolean;

  // Whether a non-pre-cut order has been processed in the Yield tab
  isYielded: boolean;

  itemList: {
    error?: {
      description: string;
      type: 'incorrect-price' | 'incorrect-product' | 'incorrect-quantity';
    }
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

