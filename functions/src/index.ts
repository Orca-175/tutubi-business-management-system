import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions';
import { collections } from 'shared/interfaces/firestore-collection-strings';

initializeApp();

import { getWriteFilterFieldOptions } from './filter-field-options/writeFilterFieldOptions';

setGlobalOptions({ maxInstances: 10 });

export {
  addSupplyOrderToInventory,
} from './addSupplyOrderToInventory';

export {
  createAdminUserWithEmailAndPassword,
} from './createAdminUserWithEmailAndPassword';

export {
  handleOrderCreated,
} from './handleOrderCreated';

export {
  handleOrderWrites,
} from './handleOrderWrites';

export {
  handleProductWrites,
} from './handleProductWrites';

export {
  handlePurchaseConfirmed,
} from './handlePurchaseConfirmed';

export {
  handlePurchaseCreated,
} from './handlePurchaseCreated';

export {
  markDepletedBatches,
} from './markDepletedBatches';

export {
  markExpiredBatches,
} from './markExpiredBatches';

export {
  placeOrder,
} from './placeOrder';

export {
  recalculateInventorySummaries,
} from './recalculateInventorySummaries';

export {
  recordTransactionToLedger,
} from './recordTransactionToLedger';

export {
  unreserveOrders,
} from './unreserveOrders';

export {
  writeInventorySummaries,
} from './writeInventorySummaries';

export const writeEmployeeFilterFieldOptions = getWriteFilterFieldOptions(collections.employees, ['role.name']);
export const writeLedgerFilterFieldOptions = getWriteFilterFieldOptions(collections.ledger, ['account', 'transactionType']);
export const writeOrderFilterFieldOptions = getWriteFilterFieldOptions(collections.orders, ['paymentMethod', 'paymentStatus', 'status']);
export const writeLedgerPurchaseFilterFieldOptions = getWriteFilterFieldOptions(collections.ledgerPurchases, ['supplierName']);
export const writePurchaseFilterFieldOptions = getWriteFilterFieldOptions(collections.purchases, ['supplierName']);
export const writeSupplyOrderFilterFieldOptions = getWriteFilterFieldOptions(collections.supplyOrders, ['supplierName']);
export const writeRoleFilterFieldOptions = getWriteFilterFieldOptions(collections.roles, ['name']);
export const writeYieldFilterFieldOptions = getWriteFilterFieldOptions(collections.yield, ['supplierName']);

