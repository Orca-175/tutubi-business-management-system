import type { TimestampBridge } from '../TimestampBridge.js';

// One product in a cart. Only the quantity is stored: names, prices and stock
// come from the products and inventory summaries, and placeOrder sets the final
// price at checkout.
export interface CartItem {
  // When the product was first added, so the cart page can keep items in order
  addedAt: TimestampBridge;

  // In kg, a positive multiple of QUANTITY_STEP_KG. Adding to the cart doesn't
  // hold any stock: placeOrder checks it at checkout.
  quantity: number;
}

// A customer's cart. The document ID is their auth uid.
//
// The security rules only check the cart's top-level shape, not its items, so
// code that reads a cart shouldn't trust them: skip items for products that no
// longer exist or with quantities that aren't valid. placeOrder checks
// everything again at checkout.
//
// Items can be changed one at a time with dotted field paths, without reading
// the cart first, e.g.
//   updateDoc(cartRef, { 'items.pork-chop.quantity': 2, updatedAt: serverTimestamp() })
// and removed with deleteField(). Setting items to {} clears the cart.
export interface Cart {
  // Keyed by product ID
  items: { [productId: string]: CartItem };
  updatedAt: TimestampBridge;
}

export interface CartData extends Cart {
  // User UID from Auth
  docId: string;
}
