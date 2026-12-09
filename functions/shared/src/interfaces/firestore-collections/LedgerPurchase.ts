import type { FirestoreDocument } from './FirestoreDocument.js';

export interface LedgerPurchase extends FirestoreDocument {
  itemList: {
    priceCost: number;

    // May be '' when the purchased supply is a whole carcass
    // (must be processed/cut before putting in storeage
    // and selling)
    //
    // Only products sold by the business has a productId
    productId: string;

    productName: string;
    quantity: number;
    totalCost: number;
  }[];
  priceCost: number;
  quantity: number;

  // Blank if purchase is not from a supplier (equipment, etc.)
  supplierId: string;

  // Business name of a supplier
  // If the purchase is not from a supplier, anything goes
  supplierName: string;

  totalCost: number;

  // Set automatically
  transactionId: number;
}

export interface LedgerPurchaseData extends LedgerPurchase {
  docId: string;
}

