import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions';
import { collections } from 'shared/interfaces/firestore-collection-strings';

initializeApp();

import { getWriteFilterFieldOptions } from './filter-field-options/writeFilterFieldOptions';

setGlobalOptions({ maxInstances: 10 });

export {
  createAdminUserWithEmailAndPassword,
} from './createAdminUserWithEmailAndPassword';

export {
  handleOrderWrites,
} from './handleOrderWrites';

export {
  handlePurchaseConfirmed,
} from './handlePurchaseConfirmed';

export {
  handlePurchaseCreated,
} from './handlePurchaseCreated';

export {
  recordTransactionToLedger,
} from './recordTransactionToLedger';

export {
  unreserveOrders,
} from './unreserveOrders';

export {
  writeInventorySummaries,
} from './writeInventorySummaries';

export const writeEmployeeFilterFieldOptions = getWriteFilterFieldOptions(collections.employees);
export const writeLedgerFilterFieldOptions = getWriteFilterFieldOptions(collections.ledger);
export const writeOrderFilterFieldOptions = getWriteFilterFieldOptions(collections.orders);
export const writeProductFilterFieldOptions = getWriteFilterFieldOptions(collections.products);
export const writePurchaseFilterFieldOptions = getWriteFilterFieldOptions(collections.ledgerPurchases);
export const writeSaleFilterFieldOptions = getWriteFilterFieldOptions(collections.ledgerSales);
export const writeSupplierFilterFieldOptions = getWriteFilterFieldOptions(collections.suppliers);
export const writeRoleFilterFieldOptions = getWriteFilterFieldOptions(collections.roles);

