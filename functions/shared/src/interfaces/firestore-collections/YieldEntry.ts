import type { FirestoreDocument } from './FirestoreDocument.js';

// The products yielded from processing a non-pre-cut supply order.
// Its docId is the docId of the supply order it was made from.
export interface YieldEntry extends FirestoreDocument {
  batchNumber: string;

  // Each product's priceCost is its sellingPrice * costRatio. Below 1 means
  // the order is profitable.
  costRatio: number;

  inputQuantity: number; // Total kg purchased
  inputTotal: number; // Total cost of the supply order

  // Whether the yielded products have been added to the inventory. The yield
  // can no longer be edited once they have.
  isAddedToInventory: boolean;

  purchaseNumber: number;
  supplierId: string;
  supplierName: string; // Supplier.businessName
  wasteQuantity: number; // inputQuantity - total kg yielded
  yieldList: {
    priceCost: number; // Per kg
    productId: string;
    productName: string;
    quantity: number; // kg yielded
    sellingPrice: number; // Product.price when the yield was recorded
  }[];
  yieldPercentage: number; // Total kg yielded / inputQuantity × 100
}

export interface YieldEntryData extends YieldEntry {
  docId: string;
}
