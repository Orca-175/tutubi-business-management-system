import type { TimestampBridge } from '../TimestampBridge.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface Purchase extends FirestoreDocument {
  batchNumber: string;
  errorList: {
    description: string;
    errorType: string;

    // Resolved errors are kept as a record instead of being removed
    isResolved: boolean;

    // Index of the item in the itemList of both the purchase and its supply
    // order. productId can't identify an item, since non-pre-cut items have
    // no productId and a product can appear more than once.
    itemIndex: number;

    productId: string;
    productName: string;
    resolvedAt: null | TimestampBridge;
  }[];

  // Whether the supplier has confirmed the purchase
  isConfirmed: boolean;

  isEmailSent: boolean;
  isPreCut: boolean;
  itemList: {
    priceCost: number;
    productId: string;
    productName: string;
    quantity: number;
    total: number;
  }[];
  purchaseNumber: number;
  supplierId: string;
  supplierName: string;
  total: number;
}

export interface PurchaseData extends Purchase {
  docId: string;
}
