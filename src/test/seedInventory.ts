// Seeds the inventory by going through the same steps as the admin pages, so
// the purchases, supply orders, inventory entries and inventory summaries all
// match. Run through seed.ts, after the products and suppliers are seeded.
//
// For each purchase:
//   1. Create the purchase. handlePurchaseCreated assigns its purchase number
//      and batch number.
//   2. Confirm the purchase. handlePurchaseConfirmed creates its supply order.
//   3. Confirm every item of the supply order.
//   4. Call addSupplyOrderToInventory, which creates the inventory entries.
//      writeInventorySummaries then updates each product's summary.
//
// Only pre-cut purchases are seeded. Purchase and batch numbers come from
// counters, so this can't simply overwrite on a second run. It stops instead
// if a seeded purchase already exists (see assertInventoryNotSeeded).
import type { InventoryEntry, InventorySummary, Purchase, SupplyOrder } from 'shared/interfaces/firestore-collections';

import { initializeApp } from 'firebase/app';
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getExpiresAtMillis } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { addSupplyOrderToInventory } from '../firebase/callable-functions/addSupplyOrderToInventory';
import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { app, db } from '../firebase/firebase';
import { SEED_PRODUCTS } from './seedProducts';
import { SEED_SUPPLIERS } from './seedSuppliers';

interface SeedPurchase {
  items: {
    productId: string;
    quantity: number; // kg
  }[];
  supplier: keyof typeof SEED_SUPPLIERS;
}

// What the business pays suppliers, as a fraction of the selling price
const COST_RATIO = 0.7;

// Chosen so the homepage has every stock state to show:
// - Pork Belly, Pork Kasim and Chicken Wings come in two batches each
// - Ribeye Steak is low on stock
// - T-Bone Steak is never purchased, so it's out of stock
// - The second Chicken Wings batch is close to expiring (see NEAR_EXPIRY)
const SEED_PURCHASES: SeedPurchase[] = [
  {
    items: [
      { productId: 'pork-belly-liempo', quantity: 40 },
      { productId: 'pork-chop', quantity: 25 },
      { productId: 'pork-kasim', quantity: 30 },
      { productId: 'pork-ribs', quantity: 20 },
    ],
    supplier: 'pork',
  },
  {
    items: [
      { productId: 'beef-brisket', quantity: 20 },
      { productId: 'beef-shank', quantity: 15 },
      { productId: 'beef-ribeye', quantity: 3 },
    ],
    supplier: 'beef',
  },
  {
    items: [
      { productId: 'chicken-breast-fillet', quantity: 30 },
      { productId: 'chicken-leg-quarter', quantity: 40 },
      { productId: 'chicken-thighs', quantity: 25 },
      { productId: 'chicken-wings', quantity: 20 },
    ],
    supplier: 'chicken',
  },
  {
    items: [
      { productId: 'pork-belly-liempo', quantity: 15 },
      { productId: 'pork-kasim', quantity: 10 },
    ],
    supplier: 'pork',
  },
  {
    items: [
      { productId: 'chicken-wings', quantity: 10 },
    ],
    supplier: 'chicken',
  },
];

// Backdates one batch so it expires soon. placeOrder won't sell a batch with
// 7 days or fewer left, so 10 days keeps it sellable but close to the cutoff.
const NEAR_EXPIRY = {
  daysLeft: 10,
  productId: 'chicken-wings',
  purchaseIndex: 4,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_INTERVAL_MS = 500;
const POLL_TIMEOUT_MS = 30_000;

// The purchase numbers would keep counting up, so seeding twice would add a
// second copy of everything. Call it before seeding anything.
export async function assertInventoryNotSeeded() {
  const seededPurchases = await getDocs(query(
    collection(db, collections.purchases),
    where('supplierId', 'in', Object.values(SEED_SUPPLIERS).map(supplier => supplier.docId)),
    limit(1),
  ));

  if (!seededPurchases.empty) {
    throw new Error('The inventory has already been seeded. Restart the emulators without the seeded data to seed it again.');
  }
}

export async function seedInventory() {
  const batchNumbers: string[] = [];

  for (const [index, seedPurchase] of SEED_PURCHASES.entries()) {
    const { batchNumber, purchaseNumber } = await seedPurchaseToInventory(seedPurchase);

    batchNumbers.push(batchNumber);
    console.log(`Added purchase no. ${purchaseNumber} (${batchNumber}) to the inventory [${index + 1}/${SEED_PURCHASES.length}]`);
  }

  await waitForInventorySummaries();
  await backdateNearExpiryBatch(batchNumbers[NEAR_EXPIRY.purchaseIndex]);
}

async function backdateNearExpiryBatch(batchNumber: string) {
  // The security rules only let staff change a batch's status, so this one
  // change skips them, using the emulator's owner token
  const ownerDb = getFirestore(initializeApp(app.options, 'seed-owner'));
  connectFirestoreEmulator(ownerDb, 'localhost', 8080, { mockUserToken: 'owner' });

  const entrySnaps = await getDocs(query(
    collection(db, collections.inventory).withConverter(getCollectionConverter<InventoryEntry>()),
    where('batchNumber', '==', batchNumber),
    where('productId', '==', NEAR_EXPIRY.productId),
  ));

  for (const entrySnap of entrySnaps.docs) {
    const { productName, shelfLife } = entrySnap.data();
    const expiresAt = Timestamp.fromMillis(getExpiresAtMillis(Date.now(), NEAR_EXPIRY.daysLeft));

    // Only the dates change, so writeInventorySummaries leaves the summary as is
    await updateDoc(doc(ownerDb, collections.inventory, entrySnap.id), {
      createdAt: Timestamp.fromMillis(expiresAt.toMillis() - shelfLife * DAY_MS),
      expiresAt,
    });
    console.log(`Backdated ${productName} batch ${batchNumber} to expire in ${NEAR_EXPIRY.daysLeft} days`);
  }
}

function getProduct(productId: string) {
  const product = SEED_PRODUCTS.find(seedProduct => seedProduct.docId === productId);

  if (!product) {
    throw new Error(`${productId} isn't one of the seeded products`);
  }
  return product;
}

async function seedPurchaseToInventory({ items, supplier: supplierKey }: SeedPurchase) {
  const supplier = SEED_SUPPLIERS[supplierKey];

  const itemList = items.map(({ productId, quantity }) => {
    const product = getProduct(productId);
    const priceCost = Math.round(product.price * COST_RATIO);

    return {
      priceCost,
      productId,
      productName: product.name,
      quantity,
      total: priceCost * quantity,
    };
  });

  // 1. Create the purchase, as the Make a Purchase form does, but with its
  // prices already filled in
  const purchase: Purchase = {
    batchNumber: '',
    createdAt: Timestamp.now(),
    errorList: [],
    isConfirmed: false,
    isEmailSent: true,
    isPreCut: true,
    itemList,
    purchaseNumber: 0,
    supplierId: supplier.docId,
    supplierName: supplier.businessName,
    total: itemList.reduce((sum, item) => sum + item.total, 0),
  };

  const purchaseRef = await addDoc(
    collection(db, collections.purchases).withConverter(getCollectionConverter<Purchase>()),
    purchase,
  );

  const { batchNumber, purchaseNumber } = await waitFor('the purchase and batch numbers', async () => {
    const data = (await getDoc(purchaseRef)).data();

    return data && data.purchaseNumber > 0 && data.batchNumber ? data : undefined;
  });

  // 2. Confirm the purchase
  await updateDoc(purchaseRef, { isConfirmed: true });

  // The supply order shares its document ID with the purchase
  const supplyOrderRef = doc(db, collections.supplyOrders, purchaseRef.id)
    .withConverter(getCollectionConverter<SupplyOrder>());

  const supplyOrder = await waitFor('the supply order', async () => (await getDoc(supplyOrderRef)).data());

  // 3. Confirm every item, as the Supply Orders page does one at a time
  const confirmedAt = Timestamp.now();

  await updateDoc(supplyOrderRef, {
    itemList: supplyOrder.itemList.map(item => ({ ...item, confirmedAt, isConfirmed: true })),
  });

  // 4. Add the supply order to the inventory
  await addSupplyOrderToInventory(purchaseRef.id);

  return { batchNumber, purchaseNumber };
}

// Polls until check returns a value, for data that a Cloud Function writes
async function waitFor<T>(description: string, check: () => Promise<T | undefined>): Promise<T> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const result = await check();

    if (result !== undefined) {
      return result;
    }
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(`Timed out waiting for ${description}. Are the functions emulator and its build up to date?`);
}

// writeInventorySummaries runs after the inventory entries are written, so
// wait until every product's summary adds up to what was purchased
async function waitForInventorySummaries() {
  const expectedQuantities = new Map<string, number>();

  for (const { items } of SEED_PURCHASES) {
    for (const { productId, quantity } of items) {
      expectedQuantities.set(productId, (expectedQuantities.get(productId) ?? 0) + quantity);
    }
  }

  for (const [productId, expectedQuantity] of expectedQuantities) {
    const summaryRef = doc(db, collections.inventorySummaries, productId)
      .withConverter(getCollectionConverter<InventorySummary>());

    await waitFor(`the ${productId} inventory summary`, async () => {
      const summary = (await getDoc(summaryRef)).data();

      return summary?.totalCurrentQuantity === expectedQuantity ? summary : undefined;
    });
  }
  console.log(`Inventory summaries are up to date for ${expectedQuantities.size} products`);
}
