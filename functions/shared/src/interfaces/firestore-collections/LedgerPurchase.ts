import type { FirestoreDocument } from './FirestoreDocument.js';

export interface LedgerPurchase extends FirestoreDocument {
  grandTotal: number;
  itemList: {
    priceCost: number;
    productId: string;
    productName: string;
    quantity: number;
    total: number;
  }[];
  price: number;
  quantity: number;

  // Business name of a supplier
  // If the purchase is not from a supplier, anything goes
  supplierName: string;

  // Blank if purchase is not from a supplier (equipment, etc.)
  supplierId: string;

  // Set automatically
  transactionId: number;
}

export interface LedgerPurchaseData extends LedgerPurchase {
  docId: string;
}

