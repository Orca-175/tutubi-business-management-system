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
  status: 'active' | 'depleted' | 'spoiled' | 'discarded';
  supplierId: string;
  supplierName: string; // Supplier.businessName
}

export interface InventoryEntryData extends InventoryEntry {
  docId: string;
}

