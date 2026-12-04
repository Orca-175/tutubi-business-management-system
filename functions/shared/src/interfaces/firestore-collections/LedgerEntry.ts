import type { FirestoreDocument } from './FirestoreDocument.js';

export interface LedgerEntry extends FirestoreDocument {
  account: string;
  collection: string; // The collection where the document of referenceId is stored
  credit:number;
  debit: number;
  entryType: 'credit' | 'debit'; // 0 for debit. Used for ensuring that debits can come before credits when fetched
  referenceId: string;
  transactionId: number;
  transactionType: 'Purchase' | 'Sale';
}

export interface LedgerEntryData extends LedgerEntry {
  docId: string;
}

