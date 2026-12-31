import type { SupplyOrderError } from '../SupplyOrderError.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface Purchase extends FirestoreDocument {
  batchNumber: string;

  // Every error flagged on the purchase's supply order, oldest first. The last
  // one of an item is also on the supply order's item, and has to be changed
  // together with it.
  errorList: (SupplyOrderError & {
    // Index of the item in the itemList of both the purchase and its supply
    // order. productId can't identify an item, since a product can appear more
    // than once.
    itemIndex: number;
  })[];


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
