import { InventoryEntry, Order } from 'shared/interfaces/firestore-collections';

// Where an order's quantities are counted in its inventory batches, based on
// its status:
//
// 'reserved': In reservedQuantity, held for a customer who may not follow
// through
//
// 'outgoing': In outgoingQuantity, committed to be sent out
//
// 'consumed': Taken out of currentQuantity, since the customer has it
//
// null: Not counted anywhere, since the order won't be sent
export type StockLocation = 'consumed' | 'outgoing' | 'reserved' | null;

export const stockLocations: Record<Order['status'], StockLocation> = {
  'Cancelled': null,
  'Confirmed': 'outgoing',
  'New': 'outgoing',
  'Out for delivery': 'outgoing',
  'Received': 'consumed',
  'Reserved': 'reserved',
};

// Each location's quantity field, and whether being in it adds to (1) or
// takes away from (-1) that field
export const stockLocationFields: Record<
  NonNullable<StockLocation>,
  [keyof InventoryEntry, -1 | 1]
> = {
  consumed: ['currentQuantity', -1],
  outgoing: ['outgoingQuantity', 1],
  reserved: ['reservedQuantity', 1],
};
