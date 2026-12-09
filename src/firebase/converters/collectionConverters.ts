// These will be phased out in favor of using getCollectionConverter().

import type { FirestoreDataConverter } from 'firebase/firestore';
import type { InventoryEntry, InventorySummary, LedgerEntry, LedgerPurchase, LedgerSale, Product, Supplier } from 'shared/interfaces/firestore-collections';

export const inventoryConverter: FirestoreDataConverter<InventoryEntry> = {
  fromFirestore(snapshot) {
    return snapshot.data() as InventoryEntry;
  },
  toFirestore(ledgerEntry: InventoryEntry) {
    return ledgerEntry;
  },
};

export const inventorySummaryConverter: FirestoreDataConverter<InventorySummary> = {
  fromFirestore(snapshot) {
    return snapshot.data() as InventorySummary;
  },
  toFirestore(ledgerEntry: InventorySummary) {
    return ledgerEntry;
  },
};

export const ledgerConverter: FirestoreDataConverter<LedgerEntry> = {
  fromFirestore(snapshot) {
    return snapshot.data() as LedgerEntry;
  },
  toFirestore(ledgerEntry: LedgerEntry) {
    return ledgerEntry;
  },
};

export const productConverter: FirestoreDataConverter<Product> = {
  fromFirestore(snapshot) {
    return snapshot.data() as Product;
  },
  toFirestore(product: Product) {
    return product;
  },
};

export const purchaseConverter: FirestoreDataConverter<LedgerPurchase> = {
  fromFirestore(snapshot) {
    return snapshot.data() as LedgerPurchase;
  },
  toFirestore(purchase: LedgerPurchase) {
    return purchase;
  },
};

export const saleConverter: FirestoreDataConverter<LedgerSale> = {
  fromFirestore(snapshot) {
    return snapshot.data() as LedgerSale;
  },
  toFirestore(sale: LedgerSale) {
    return sale;
  },
};

export const supplierConverter: FirestoreDataConverter<Supplier> = {
  fromFirestore(snapshot) {
    return snapshot.data() as Supplier;
  },
  toFirestore(supplier: Supplier) {
    return supplier;
  },
};

