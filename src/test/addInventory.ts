import type { ProductData, SupplierData } from 'shared/interfaces/firestore-collections';

import { signInWithEmailAndPassword } from 'firebase/auth/web-extension';
import { collection, doc, getDocs, Timestamp, writeBatch } from 'firebase/firestore';

import { auth, db } from '../firebase/firebase';

await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

// Helper to generate a realistic batch number
const generateBatchNumber = (daysAgo: number, index: number) => {
  const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');
  return `BATCH-${dateStr}-${String(index).padStart(3, '0')}`;
};

// Wholesale costs to keep data consistent across the database
const COST_PRICES: Record<string, number> = {
  'Beef Brisket': 280, 'Beef Tapa': 330, 'Bistek Cut': 350, 'Buto\'t Balat': 130, 'Chicken Breast': 160,
  'Chicken Liver': 110, 'Chicken Wings': 140, Giniling: 220,
  'Kaldereta Cut': 290, Kasim: 210, Liempo: 260,
  Pata: 190, Tenderloin: 290,
};

async function seedInventory() {
  console.log('🌱 Fetching existing Product and Supplier IDs...');
  const [prodSnap, supSnap] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'suppliers')),
  ]);
  
  const products = prodSnap.docs.map(d => ({ docId: d.id, ...d.data() } as ProductData));
  const suppliers = supSnap.docs.map(d => ({ docId: d.id, ...d.data() } as SupplierData));

  const findProduct = (name: string) => products.find(p => p.name === name);
  const findSupplier = (name: string) => suppliers.find(s => s.businessName === name);

  const batch = writeBatch(db);
  const inventoryCol = collection(db, 'inventory');
  const now = Timestamp.now();

  // Define our mock inventory entries
  const mockInventory = [
    // 1. SPOILAGE RISK: Liempo received 2 days ago, shelf life is 3 days. Expires tomorrow!
    {
      currentQty: 15,
      daysReceivedAgo: 2,
      initialQty: 50,
      priceCost: 260,
      productName: 'Liempo',
      status: 'active' as const,
      supplierName: 'Bulacan Premium Pork Farms',
    },
    // 2. OPTIMAL: Giniling received today, shelf life 2 days. Plenty of stock.
    {
      currentQty: 30,
      daysReceivedAgo: 0,
      initialQty: 30,
      priceCost: 220,
      productName: 'Giniling',
      status: 'active' as const,
      supplierName: 'Bulacan Premium Pork Farms',
    },
    // 3. LOW STOCK: Buto't Balat received 1 day ago. Almost sold out.
    {
      currentQty: 4,
      daysReceivedAgo: 1,
      initialQty: 40,
      priceCost: 130,
      productName: 'Buto\'t Balat',
      status: 'active' as const,
      supplierName: 'Nueva Ecija Poultry Supply',
    },
    // 4. SPOILED: Chicken Liver received 1 day ago, shelf life is ONLY 1 day. 
    // We intentionally set status to 'spoiled' to test your dashboard's waste tracking!
    {
      currentQty: 5,
      daysReceivedAgo: 1,
      initialQty: 10,
      priceCost: 110,
      productName: 'Chicken Liver',
      status: 'spoiled' as const,
      supplierName: 'Nueva Ecija Poultry Supply', 
    },
    // 5. OPTIMAL: Bistek Cut received today, shelf life 4 days.
    {
      currentQty: 20,
      daysReceivedAgo: 0,
      initialQty: 20,
      priceCost: 350,
      productName: 'Bistek Cut',
      status: 'active' as const,
      supplierName: 'Batangas Beef Distributors',
    },
    // 6. OPTIMAL: Pata received 2 days ago, shelf life 4 days. Good to go.
    {
      currentQty: 18,
      daysReceivedAgo: 2,
      initialQty: 25,
      priceCost: 190,
      productName: 'Pata',
      status: 'active' as const,
      supplierName: 'Bulacan Premium Pork Farms',
    },
  ];

  console.log('🌱 Creating inventory batches...');

  mockInventory.forEach((item, index) => {
    const product = findProduct(item.productName);
    const supplier = findSupplier(item.supplierName);

    if (!product || !supplier) {
      console.warn(`⚠️ Skipping ${item.productName}: Product or Supplier not found in DB.`);
      return;
    }

    // Calculate expiration date based on when it was received + shelf life
    const receivedDate = Date.now() - item.daysReceivedAgo * 24 * 60 * 60 * 1000;
    const shelfLifeMs = product.shelfLife * 24 * 60 * 60 * 1000;
    const expiresAt = Timestamp.fromMillis(receivedDate + shelfLifeMs);

    const docRef = doc(inventoryCol);

    batch.set(docRef, {
      batchNumber: generateBatchNumber(item.daysReceivedAgo, index + 1),
      createdAt: now,
      currentQuantity: item.currentQty,
      expiresAt: expiresAt,
      outgoingQuantity: 0,
      priceCost: item.priceCost, // <--- The new field!
      productId: product.docId,
      productName: product.name,
      reservedQuantity: 0,
      shelfLife: product.shelfLife,
      status: item.status,       // <--- The new field!
      supplierId: supplier.docId,
      supplierName: supplier.businessName,
    });
  });

  try {
    await batch.commit();
    console.log(`✅ Successfully seeded ${mockInventory.length} inventory batches!`);
  } catch (error) {
    console.error('❌ Error seeding inventory:', error);
  }
}

seedInventory();
