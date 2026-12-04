import type { Address } from '../Address.js';
import type { FullName } from '../FullName.js';
import type { TimestampBridge } from '../TimestampBridge.js';
import type { FirestoreDocument } from './FirestoreDocument.js';

export interface Order extends FirestoreDocument {
  customerAddress: Address;
  customerId: string;
  customerName: FullName;

  // Customer's full name as a queryable string
  customerNameString: string;

  isReservation: boolean;

  itemList: {
    // Batch number of inventory entry alloted by the system
    batchNumber: string;

    // Document ID of inventory batch
    inventoryEntryId: string;

    priceCost: number;

    // Price per kg at the time of order
    priceSold: number;

    productId: string;
    productName: string;

    // totalRevenue - totalCost
    profit: number;

    quantity: number;
    totalCost: number;
    totalRevenue: number;
  }[];

  // 'Cancelled': Order has been cancelled
  //
  // 'Confirmed': Business has confirmed the order and it is set to be sent
  //
  // 'New': A new order whose status has not been set
  //
  // 'Out for delivery': Ordered product is in transit
  //
  // 'Paid': Customer has fully payed for the order
  //
  // 'Received': Client has received their order
  //
  // 'Reserved': The order is a reservation. Will be set to "Paid" when
  // the customer follows through and pays for the order.
  status: 'Cancelled' | 'Confirmed' | 'New' | 'Out for delivery' | 'Paid' |
    'Received' | 'Reserved';

  // Total profit from adding up all profit fields in itemList
  totalProfit: number;

  totalRevenue: number;

  // Date to un-reserve quantity when client does not follow through
  unreserveAt?: TimestampBridge;
}

export interface OrderData extends Order {
  docId: string;
}

