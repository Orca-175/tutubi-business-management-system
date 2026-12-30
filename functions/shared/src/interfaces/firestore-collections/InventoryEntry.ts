import type { TimestampBridge } from '../TimestampBridge.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface InventoryEntry extends FirestoreDocument {
  batchNumber: string;

  // Quantities are stored in kg. Once a batch is discarded, expired or
  // spoiled, whatever is left here is how much was lost.
  currentQuantity: number;

  expiresAt: TimestampBridge;
  outgoingQuantity: number;
  priceCost: number;
  productId: string;
  productName: string;
  reservedQuantity: number;
  shelfLife: number; // Shelf life in days

  // Only active batches can be sold and are counted in inventory summaries.
  //
  // 'Active': In stock and sellable
  //
  // 'Depleted': All of the batch has been used up
  //
  // 'Discarded': Thrown out or otherwise removed from the inventory by staff
  //
  // 'Expired': Past its expiry date. Set by the system, not by staff, whether
  // or not the meat has gone bad.
  //
  // 'Spoiled': Found by staff to have gone bad, which can happen before the
  // expiry date
  status: 'Active' | 'Depleted' | 'Discarded' | 'Expired' | 'Spoiled';
  supplierId: string;
  supplierName: string; // Supplier.businessName
}

export interface InventoryEntryData extends InventoryEntry {
  docId: string;
}

