import type { Address } from '../Address.ts';
import type { FullName } from '../FullName.ts';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface Client extends FirestoreDocument {
  address: Address; // Where orders are delivered
  businessName: string;
  email: string; // The email they sign in with. Can't be changed.
  name: FullName; // The contact person for orders and deliveries
  phone: string;
}

export interface ClientData extends Client {
  // User UID from Auth
  docId: string;
}

