import type { FirestoreDocument } from './FirestoreDocument.js';

export interface LedgerPurchase extends FirestoreDocument {
  itemList: {
    priceCost: number;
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

