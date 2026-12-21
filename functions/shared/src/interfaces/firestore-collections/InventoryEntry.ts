import type { TimestampBridge } from '../TimestampBridge.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface InventoryEntry extends FirestoreDocument {
  batchNumber: string;
  currentQuantity: number; // Quantities are stored in kg
  expiresAt: TimestampBridge;
  outgoingQuantity: number;
  priceCost: number;
  productId: string;
  productName: string;
  reservedQuantity: number;
  shelfLife: number; // Shelf life in days

  // Only active batches can be sold and are counted in inventory summaries.
  //
  // 'active': In stock and sellable
  //
  // 'depleted': All of the batch has been used up
  //
  // 'discarded': Thrown out or otherwise removed from the inventory
  //
  // 'expired': Past its expiry date. Set by the system, not by staff, whether
  // or not the meat has gone bad.
  //
  // 'spoiled': Found by staff to have gone bad, which can happen before the
  // expiry date
  status: 'active' | 'depleted' | 'discarded' | 'expired' | 'spoiled';
  supplierId: string;
  supplierName: string; // Supplier.businessName
}

export interface InventoryEntryData extends InventoryEntry {
  docId: string;
}

