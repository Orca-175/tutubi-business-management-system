import type { Address } from '../Address.js';
import type { FullName } from '../FullName.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface Supplier extends FirestoreDocument {
  address: Address;
  businessName: string;
  email: string;
  ownerName: FullName;

  // Queryable full name
  ownerNameString: string;

  phone: string;
};

export interface SupplierData extends Supplier {
  docId: string;
}

