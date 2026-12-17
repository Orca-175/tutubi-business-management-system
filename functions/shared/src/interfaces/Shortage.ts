// A product that placeOrder couldn't fully allocate. Sent as
// details.shortages in its 'failed-precondition' error, so the client can show
// which products in the cart are short.
//
// Available quantities are in kg, rounded down to a quantity that can be
// ordered.
export interface Shortage {
  // Available for the kind of order that was requested. Less than
  // availableToOrder for reservations, which need stock that stays fresh
  // through the hold.
  available: number;

  // Available for a regular order
  availableToOrder: number;

  productId: string;
  productName: string;
  requested: number;
}
