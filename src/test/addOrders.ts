import type { ClientData, InventoryEntryData, ProductData } from 'shared/interfaces/firestore-collections';

import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDocs, Timestamp, writeBatch } from 'firebase/firestore';

import { auth, db } from '../firebase/firebase';

await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

// 2. Constants
const UNRESERVE_DAYS = 5; // Consistent offset for unreserveAt

const daysAgo = (days: number) => Timestamp.fromMillis(Date.now() - days * 86400000);
const fullNameString = (n: { firstName: string; lastName: string; middleName: string; }) =>
  `${n.firstName} ${n.middleName} ${n.lastName}`.replace(/\s+/g, ' ').trim();

async function seedOrders() {
  console.log('🌱 Fetching clients, inventory, and products...');
  const [clientSnap, invSnap, prodSnap] = await Promise.all([
    getDocs(collection(db, 'clients')),
    getDocs(collection(db, 'inventory')),
    getDocs(collection(db, 'products')),
  ]);

  const clients = clientSnap.docs.map(d => ({ docId: d.id, ...d.data() } as ClientData));
  const products = prodSnap.docs.map(d => ({ docId: d.id, ...d.data() } as ProductData));

  // Build the FIFO batch pool: only ACTIVE batches with stock, oldest expiry first.
  const batchPool = invSnap.docs
    .map(d => ({ docId: d.id, ...d.data() } as InventoryEntryData))
    .filter(b => b.status === 'active' && b.currentQuantity > 0)
    .sort((a, b) => a.expiresAt.toMillis() - b.expiresAt.toMillis())
    .map(b => ({
      batchNumber: b.batchNumber,
      inventoryEntryId: b.docId,
      priceCost: b.priceCost, // Now pulled directly from the batch!
      productId: b.productId,
      productName: b.productName,
      remaining: b.currentQuantity as number, // Live tally, decremented as we allocate
    }));

  if (batchPool.length === 0) {
    console.warn('No active inventory batches with stock > 0. Seed inventory first.');
  }
  if (clients.length === 0) {
    console.warn('No clients found. Seed clients first.');
  }

  // Allocate `qty` kg of `productId` from the oldest matching batch.
  // Returns null if nothing is available (enforces both constraints).
  function allocate(productId: string, wanted: number) {
    const batch = batchPool.find(b => b.productId === productId && b.remaining > 0);
    if (!batch) return null;
    const qty = Math.min(wanted, batch.remaining); // never exceed the batch
    batch.remaining -= qty;
    return { batch, qty };
  }

  const batch = writeBatch(db);
  const ordersCol = collection(db, 'orders');

  console.log('Generating \'New\' orders within available stock...');
  let created = 0;

  // Generate 20 orders
  for (let i = 0; i < 20; i++) {
    const customer = clients[Math.floor(Math.random() * clients.length)];
    const isReservation = i % 3 === 0; // ~1/3 are reservations
    const createdAt = daysAgo(Math.floor(Math.random() * 4)); // spread over last 4 days
    const unreserveAt = Timestamp.fromMillis(createdAt.toMillis() + UNRESERVE_DAYS * 86400000);

    const itemList: any[] = [];
    // pick 1–3 distinct products for this order
    const shuffled = [...products].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));

    for (const p of shuffled) {
      const wanted = 1 + Math.floor(Math.random() * 5); // 1–5 kg
      const alloc = allocate(p.docId, wanted);
      if (!alloc) continue; // no stock → skip this product entirely

      const priceSold = p.price; // Selling price from the product document
      const priceCost = alloc.batch.priceCost; // Cost from the inventory batch!
      const totalCost = priceCost * alloc.qty;
      const totalRevenue = priceSold * alloc.qty;

      itemList.push({
        batchNumber: alloc.batch.batchNumber,
        inventoryEntryId: alloc.batch.inventoryEntryId,
        priceCost,
        priceSold,
        productId: p.docId,
        productName: p.name,
        profit: totalRevenue - totalCost,
        quantity: alloc.qty,
        totalCost,
        totalRevenue,
      });
    }

    if (itemList.length === 0) continue; // skip empty orders

    const totalRevenue = itemList.reduce((s, x) => s + x.totalRevenue, 0);
    const totalProfit = itemList.reduce((s, x) => s + x.profit, 0);

    batch.set(doc(ordersCol), {
      createdAt,
      customerAddress: customer.address,
      customerId: customer.docId,
      customerName: customer.name,
      customerNameString: fullNameString(customer.name),
      isReservation,
      itemList,
      status: 'New', // Cloud function will ignore these until confirmed
      totalProfit,
      totalRevenue,
      unreserveAt,
    });
    created++;
  }

  try {
    await batch.commit();
    console.log(`✅ Seeded ${created} 'New' orders (all within available batch stock).`);
  } catch (e) {
    console.error('❌', e);
  }
}

seedOrders().catch(e => { console.error('❌', e); });
