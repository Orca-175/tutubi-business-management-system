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

  // One entry per product and inventory batch. When one batch can't cover
  // a product, placeOrder splits it across several, so a product can appear
  // more than once. Reports should group entries by productId and sum their
  // quantities and amounts, not count entries.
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

  // Sequential number customers and staff can refer to the order by. Assigned
  // by handleOrderCreated right after the order is created, so it's 0 until
  // then.
  orderNumber: number;

  // How the customer pays. Unset only on a reservation the customer hasn't
  // committed to yet. Setting it is how they follow through.
  //
  // 'cash': Paid in cash on delivery
  //
  // 'cashless': Paid online through a payment provider
  paymentMethod?: 'cash' | 'cashless';

  // 'Paid': Customer has fully paid for the order
  //
  // 'Refunded': Payment has been returned to the customer
  //
  // 'Unpaid': No payment has been received yet
  paymentStatus: 'Paid' | 'Refunded' | 'Unpaid';

  // 'Cancelled': Order has been cancelled
  //
  // 'Confirmed': Business has confirmed the order and it is set to be sent
  //
  // 'New': A new order whose status has not been set
  //
  // 'Out for delivery': Ordered product is in transit
  //
  // 'Received': Client has received their order. Set by the business once the
  // delivery is made.
  //
  // 'Reserved': The order is a reservation. Will be set to "Confirmed" once
  // the customer follows through by choosing a payment method.
  status: 'Cancelled' | 'Confirmed' | 'New' | 'Out for delivery' | 'Received' |
    'Reserved';

  // Total profit from adding up all profit fields in itemList
  totalProfit: number;

  totalRevenue: number;

  // Date to un-reserve quantity when client does not follow through
  unreserveAt?: TimestampBridge;
}

export interface OrderData extends Order {
  docId: string;
}

