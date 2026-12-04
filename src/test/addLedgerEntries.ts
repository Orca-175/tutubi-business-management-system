import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDocs, Timestamp, writeBatch } from 'firebase/firestore';

import { auth, db } from '../firebase/firebase';

await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

// 2. Constants & Helpers
const ACCOUNTS = {
  accountsPayable: 'Accounts Payable',
  cash: 'Cash',
  inventory: 'Inventory',
  operatingExpense: 'Operating Expense',
  salesRevenue: 'Sales Revenue',
} as const;

const WALKIN = { firstName: 'Walk-in', lastName: '', middleName: '' };

// Helper to generate a Timestamp for X days ago
const daysAgo = (days: number) => {
  const ms = Date.now() - days * 24 * 60 * 60 * 1000;
  return Timestamp.fromMillis(ms);
};

// Fixed prices based on our seed-products.ts to keep profit margins consistent
const PRICES = {
  'Bistek Cut': { priceCost: 350, priceSold: 450 },
  'Buto\'t Balat': { priceCost: 130, priceSold: 160 },
  'Chicken Breast': { priceCost: 160, priceSold: 200 },
  Giniling: { priceCost: 220, priceSold: 280 },
  Liempo: { priceCost: 260, priceSold: 320 },
};

async function seedHistoricalLedger() {
  console.log('🌱 Fetching existing Product and Supplier IDs...');
  const [prodSnap, supSnap] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'suppliers')),
  ]);
  const productIds = new Map<string, string>();
  prodSnap.docs.forEach((d) => productIds.set(d.data().name, d.id));
  const supplierIds = new Map<string, string>();
  supSnap.docs.forEach((d) => supplierIds.set(d.data().businessName, d.id));

  const pid = (name: string) => productIds.get(name) || '';
  const sid = (name: string) => supplierIds.get(name) || '';

  console.log('🌱 Generating 30 days of transaction history...');
  
  // We will collect all operations here. Firestore batches max out at 500 ops.
  let batch = writeBatch(db);
  let opCount = 0;
  let currentTxId = 1;

  // Helper to commit batch if it gets too large
  const commitIfFull = async () => {
    if (opCount >= 450) {
      await batch.commit();
      console.log(`   ✔ Committed batch of ${opCount} operations.`);
      batch = writeBatch(db);
      opCount = 0;
    }
  };

  // --- GENERATION LOOP ---
  for (let days = 30; days >= 1; days--) {
    const date = daysAgo(days);
    const dayOfWeek = date.toDate().getDay(); // 0 = Sunday, 6 = Saturday

    // 1. SUPPLIER PURCHASES (Mondays and Thursdays)
    if (dayOfWeek === 1 || dayOfWeek === 4) {
      const isPork = dayOfWeek === 1;
      const supplierName = isPork ? 'Bulacan Premium Pork Farms' : 'Nueva Ecija Poultry Supply';
      const items = isPork 
        ? [{ priceCost: 260, productId: pid('Liempo'), productName: 'Liempo', quantity: 50, totalCost: 13000 },
           { priceCost: 220, productId: pid('Giniling'), productName: 'Giniling', quantity: 30, totalCost: 6600 }]
        : [{ priceCost: 130, productId: pid('Buto\'t Balat'), productName: 'Buto\'t Balat', quantity: 40, totalCost: 5200 },
           { priceCost: 160, productId: pid('Chicken Breast'), productName: 'Chicken Breast', quantity: 20, totalCost: 3200 }];
      
      const totalCost = items.reduce((sum, i) => sum + i.totalCost, 0);
      const txId = currentTxId++;

      const pRef = doc(collection(db, 'ledgerPurchases'));
      const e1Ref = doc(collection(db, 'ledger'));
      const e2Ref = doc(collection(db, 'ledger'));

      batch.set(pRef, { createdAt: date, itemList: items, priceCost: 0, quantity: 0, supplierId: sid(supplierName), supplierName, totalCost, transactionId: txId });
      batch.set(e1Ref, { account: ACCOUNTS.inventory, collection: 'ledgerPurchases', createdAt: date, credit: 0, debit: totalCost, entryType: 'debit', referenceId: pRef.id, transactionId: txId, transactionType: 'Purchase' });
      batch.set(e2Ref, { account: ACCOUNTS.cash, collection: 'ledgerPurchases', createdAt: date, credit: totalCost, debit: 0, entryType: 'credit', referenceId: pRef.id, transactionId: txId, transactionType: 'Purchase' });
      
      opCount += 3;
      await commitIfFull();
    }

    // 2. SALES (Every day, with volume spikes on weekends and quincena)
    let salesVolume = 1; 
    if (dayOfWeek === 0 || dayOfWeek === 6) salesVolume = 3; // Weekend spike
    if (days === 15 || days === 30) salesVolume = 4;         // Quincena (Payday) spike

    for (let i = 0; i < salesVolume; i++) {
      const txId = currentTxId++;
      
      // Mix up the products sold
      const productKeys = Object.keys(PRICES);
      const randomProduct1 = productKeys[Math.floor(Math.random() * productKeys.length)];
      const randomProduct2 = productKeys[Math.floor(Math.random() * productKeys.length)];
      
      const qty1 = Math.floor(Math.random() * 5) + 2; // 2 to 6 kg
      const qty2 = Math.floor(Math.random() * 4) + 1; // 1 to 4 kg

      const item1 = { ...PRICES[randomProduct1], productId: pid(randomProduct1), productName: randomProduct1, profit: (PRICES[randomProduct1].sold - PRICES[randomProduct1].cost) * qty1, quantity: qty1, totalCost: PRICES[randomProduct1].cost * qty1, totalRevenue: PRICES[randomProduct1].sold * qty1 };
      const item2 = { ...PRICES[randomProduct2], productId: pid(randomProduct2), productName: randomProduct2, profit: (PRICES[randomProduct2].sold - PRICES[randomProduct2].cost) * qty2, quantity: qty2, totalCost: PRICES[randomProduct2].cost * qty2, totalRevenue: PRICES[randomProduct2].sold * qty2 };

      const totalRevenue = item1.totalRevenue + item2.totalRevenue;
      const totalProfit = item1.profit + item2.profit;

      const sRef = doc(collection(db, 'ledgerSales'));
      const e1Ref = doc(collection(db, 'ledger'));
      const e2Ref = doc(collection(db, 'ledger'));

      batch.set(sRef, { 
        createdAt: date, customerId: '', customerName: WALKIN, customerNameString: 'Walk-in', itemList: [item1, item2], 
        totalProfit, totalRevenue, 
        transactionId: txId, 
      });
      batch.set(e1Ref, { account: ACCOUNTS.cash, collection: 'ledgerSales', createdAt: date, credit: 0, debit: totalRevenue, entryType: 'debit', referenceId: sRef.id, transactionId: txId, transactionType: 'Sale' });
      batch.set(e2Ref, { account: ACCOUNTS.salesRevenue, collection: 'ledgerSales', createdAt: date, credit: totalRevenue, debit: 0, entryType: 'credit', referenceId: sRef.id, transactionId: txId, transactionType: 'Sale' });

      opCount += 3;
      await commitIfFull();
    }
  }

  // Final commit
  if (opCount > 0) {
    await batch.commit();
    console.log('   ✔ Final batch committed.');
  }

  console.log('✅ Successfully seeded 30 days of historical ledger data!');
}

seedHistoricalLedger().catch((e) => { console.error('❌', e); });
