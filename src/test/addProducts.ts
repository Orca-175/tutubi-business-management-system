import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, Timestamp, writeBatch } from 'firebase/firestore';

import { auth, db } from '../firebase/firebase';

await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

const mockProducts = [
  { name: 'Liempo', price: 320, shelfLife: 3 },
  { name: 'Giniling', price: 280, shelfLife: 2 },
  { name: 'Kasim', price: 260, shelfLife: 3 },
  { name: 'Pata', price: 240, shelfLife: 4 },
  { name: 'Tenderloin', price: 350, shelfLife: 3 },
  { name: 'Buto\'t Balat', price: 160, shelfLife: 3 },
  { name: 'Chicken Breast', price: 200, shelfLife: 3 },
  { name: 'Chicken Liver', price: 140, shelfLife: 1 },
  { name: 'Chicken Wings', price: 180, shelfLife: 3 },
  { name: 'Bistek Cut', price: 450, shelfLife: 4 },
  { name: 'Kaldereta Cut', price: 380, shelfLife: 4 },
  { name: 'Beef Tapa', price: 420, shelfLife: 3 },
  { name: 'Beef Brisket', price: 360, shelfLife: 4 },
];

// 3. The Seeding Function
async function seedProducts() {
  console.log('🌱 Starting to seed products...');

  const batch = writeBatch(db);
  const productsCollection = collection(db, 'products');

  // Timestamp.now() from the client SDK perfectly satisfies your TimestampBridge interface
  const now = Timestamp.now(); 

  mockProducts.forEach((product) => {
    // Create a new document reference with an auto-generated ID
    const docRef = doc(productsCollection);
    
    batch.set(docRef, {
      createdAt: now,
      name: product.name,
      price: product.price,
      shelfLife: product.shelfLife, 
    });
  });

  try {
    await batch.commit();
    console.log(`✅ Successfully seeded ${mockProducts.length} products!`);
  } catch (error) {
    console.error('❌ Error seeding products:', error);
  }
}

seedProducts();
