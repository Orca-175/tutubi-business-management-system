import type { FirestoreDocument } from './FirestoreDocument.js';

// A product that the business sells
export interface Product extends FirestoreDocument {
  // The kind of meat, used to filter products on the customer homepage
  category: 'Beef' | 'Chicken' | 'Pork';

  // Shown to customers on the homepage, e.g. what dishes the cut is good for
  description: string;

  // Download URL of the product's picture in Firebase Storage. Empty when the
  // product has no picture yet.
  imageUrl: string;

  name: string;
  price: number; // Price per kg
  shelfLife: number; // Days before expiry in days
}

export interface ProductData extends Product {
  docId: string;
}
