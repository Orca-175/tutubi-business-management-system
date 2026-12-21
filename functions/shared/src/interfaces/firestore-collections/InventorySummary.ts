import type { FirestoreDocument } from './FirestoreDocument.js';

// Totals of a product's active inventory batches. Depleted, discarded, expired
// and spoiled batches aren't counted.
//
// Document ID in Firestore should be the product's document ID
export interface InventorySummary extends FirestoreDocument {
  productName: string;
  totalCurrentQuantity: number; // Quantities are stored in kg

  // How much a customer can order: the available quantity (current minus
  // outgoing and reserved) of batches past the expiry cutoff, rounded down to
  // an orderable quantity. Matches what placeOrder will sell for a regular
  // order. See shared/helpers/orderableStock.
  totalOrderableQuantity: number;

  totalOutgoingQuantity: number;

  // Like totalOrderableQuantity, but for reservations, whose batches also
  // need to last through the reservation hold
  totalReservableQuantity: number;

  totalReservedQuantity: number;
}

export interface InventorySummaryData extends InventorySummary {
  docId: string;
}
