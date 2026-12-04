import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, Timestamp, writeBatch } from 'firebase/firestore';

import { auth, db } from '../firebase/firebase';

await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');
// 2. Define the Mock Data
const mockSuppliers = [
  {
    address: {
      barangay: 'Bagbaguin',
      city: 'Santa Maria',
      houseNumber: '45',
      region: 'Region III (Central Luzon)',
      street: 'Maharlika Highway',
    },
    businessName: 'Bulacan Premium Pork Farms',
    email: 'roberto.cruz@bulacanpork.ph',
    ownerName: { firstName: 'Roberto', lastName: 'Cruz', middleName: 'Santos' },
    ownerNameString: 'Roberto Santos Cruz',
    phone: '09171234567',
  },
  {
    address: {
      barangay: 'Tabing Ilog',
      city: 'Palayan',
      houseNumber: '12',
      region: 'Region III (Central Luzon)',
      street: 'Brgy. Road 5',
    },
    businessName: 'Nueva Ecija Poultry Supply',
    email: 'm.gonzales@nepoultry.com',
    ownerName: { firstName: 'Maria', lastName: 'Gonzales', middleName: 'Reyes' },
    ownerNameString: 'Maria Reyes Gonzales',
    phone: '09189876543',
  },
  {
    address: {
      barangay: 'Pallocan West',
      city: 'Batangas City',
      houseNumber: '88',
      region: 'Region IV-A (CALABARZON)',
      street: 'J.P. Laurel Avenue',
    },
    businessName: 'Batangas Beef Distributors',
    email: 'pedro.tan@batangasbeef.ph',
    ownerName: { firstName: 'Pedro', lastName: 'Tan', middleName: 'Lim' },
    ownerNameString: 'Pedro Lim Tan',
    phone: '09201112233',
  },
  {
    address: {
      barangay: 'St. Joseph',
      city: 'Manila',
      houseNumber: '102',
      region: 'NCR (Metro Manila)',
      street: 'Dimasalang Street',
    },
    businessName: 'Manila Meat & Cold Storage',
    email: 'elena.ramos@manilameat.com',
    ownerName: { firstName: 'Elena', lastName: 'Ramos', middleName: 'Villanueva' },
    ownerNameString: 'Elena Villanueva Ramos',
    phone: '09154445566',
  },
];

// 3. The Seeding Function
async function seedSuppliers() {
  console.log('🌱 Starting to seed suppliers...');

  const batch = writeBatch(db);
  const suppliersCollection = collection(db, 'suppliers');

  const now = Timestamp.now();

  mockSuppliers.forEach((supplier) => {
    const docRef = doc(suppliersCollection);

    batch.set(docRef, {
      address: supplier.address,
      businessName: supplier.businessName,
      createdAt: now,
      email: supplier.email,
      ownerName: supplier.ownerName,
      ownerNameString: supplier.ownerNameString,
      phone: supplier.phone,
    });
  });

  try {
    await batch.commit();
    console.log(`✅ Successfully seeded ${mockSuppliers.length} suppliers!`);
  } catch (error) {
    console.error('❌ Error seeding suppliers:', error);
  }
}

seedSuppliers();
