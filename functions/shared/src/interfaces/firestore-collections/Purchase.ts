import type { FullName } from '../FullName.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface Purchase extends FirestoreDocument {
  batchNumber: string;

  // Whether the supplier has confirmed the purchase
  confirmed: boolean;

  emailSent: boolean;
  errorList: {
    description: string;
    errorType: string;
    productId: string;
    productName: string;
  }[];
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
  supplierName: FullName;

  // Queryable full name
  supplierNameString: string;

  total: number;
}

export interface PurchaseData extends Purchase {
  docId: string;
}
