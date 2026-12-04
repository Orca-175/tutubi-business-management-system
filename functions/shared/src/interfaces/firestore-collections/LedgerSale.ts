import type { FullName } from '../FullName.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface LedgerSale extends FirestoreDocument {
  // '' when customerName is 'Walk-in'
  // Otherwise, the Auth UUID of the customer in the system
  customerId: string;

  // 'Walk-in' as firstName when the sale is made with a customer in the storefront
  // Otherwise, the full name of the client that made an order in the
  // client portal
  customerName: FullName;

  // Customer's full name as a queryable string
  customerNameString: string;

  itemList: {
    priceCost: number;
    priceSold: number;
    productId: string;
    productName: string;
    profit: number; // totalRevenue - totalCost
    quantity: number;
    totalCost: number;
    totalRevenue: number;
  }[];
  totalProfit: number;
  totalRevenue: number;

  // Set automatically
  transactionId: number;
}

export interface LedgerSaleData extends LedgerSale {
  docId: string;
}

