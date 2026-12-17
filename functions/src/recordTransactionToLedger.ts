import { HttpsError, onCall } from 'firebase-functions/https';
import { LedgerPurchase, LedgerSale } from 'shared/interfaces/firestore-collections';

import { recordTransaction } from './helpers/recordTransaction';

// A single call to recordTransactionToLedger will create two ledger entries, for
// debit and credit
interface Arguments {
  credit: {
    account: string;
    value: number;
  },
  debit: {
    account: string;
    value: number;
  },
  purchase?: LedgerPurchase;
  sale?: LedgerSale;
}

// Add sale/purchase details of a transaction to their respective collections
// and then record the transaction into the ledger
//
// A callable wrapper for recordTransaction()
export const recordTransactionToLedger = onCall<Arguments>(async request => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in to perform this operation.');
  }

  if (request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'You do not have permission to perform this operation.');
  }

  await recordTransaction(request.data);
});

