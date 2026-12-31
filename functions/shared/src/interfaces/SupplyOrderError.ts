import type { TimestampBridge } from './TimestampBridge.js';

// Something wrong with an item of a supply order, flagged by the staff who
// received it. The staff handling the purchase then settles it with the
// supplier and records a resolution, which tells the receiving staff what to do.
export interface SupplyOrderError {
  // The item as it was before its first error
  ordered: SupplyOrderItemDetails;

  // What actually arrived. The productId is empty if it isn't a product the
  // business has.
  received: SupplyOrderItemDetails;

  // Null until it's settled with the supplier. Can still be changed until the
  // item is confirmed or its order is processed.
  resolution: null | {
    note: string;
    resolvedAt: TimestampBridge;

    // Keep as received: the item is changed to what the business keeps and pays for
    // Wait for delivery: the supplier will send what's missing, or a replacement
    // Removed from order: the item isn't paid for or added to the inventory and
    // has been removed from the order
    type: 'Keep as received' | 'Removed from order' | 'Wait for delivery';
  };

  type: 'Incorrect price' | 'Incorrect product' | 'Incorrect quantity';
}

export interface SupplyOrderItemDetails {
  priceCost: number;
  productId: string;
  productName: string;
  quantity: number;
}
