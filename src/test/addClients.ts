import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, Timestamp, writeBatch } from 'firebase/firestore';

import { auth, db } from '../firebase/firebase';

await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

// 2. Define the Mock Data
const mockClients = [
  {
    address: {
      barangay: 'Poblacion',
      city: 'Manila',
      houseNumber: '14',
      region: 'NCR (Metro Manila)',
      street: 'Rizal Street',
    },
    avatarPath: '',
    businessName: 'Aling Nena\'s Carinderia',
    email: 'nena.cruz@carinderia.ph',
    name: { firstName: 'Nena', lastName: 'Cruz', middleName: 'Santos' },
    phone: '09171112233',
  },
  {
    address: {
      barangay: 'Cubao',
      city: 'Quezon City',
      houseNumber: '88',
      region: 'NCR (Metro Manila)',
      street: 'Aurora Boulevard',
    },
    avatarPath: '',
    businessName: 'Tasty Bites Eatery',
    email: 'marco@tastybites.com',
    name: { firstName: 'Marco', lastName: 'Villanueva', middleName: 'Lim' },
    phone: '09184445566',
  },
  {
    address: {
      barangay: 'Pallocan West',
      city: 'Batangas City',
      houseNumber: '5',
      region: 'Region IV-A (CALABARZON)',
      street: 'J.P. Laurel Avenue',
    },
    avatarPath: '',
    businessName: 'Barangay 102 Canteen',
    email: 'sofia.g@brgy102canteen.ph',
    name: { firstName: 'Sofia', lastName: 'Gonzales', middleName: 'Reyes' },
    phone: '09207778899',
  },
  {
    address: {
      barangay: 'Bagbaguin',
      city: 'Santa Maria',
      houseNumber: '45',
      region: 'Region III (Central Luzon)',
      street: 'Maharlika Highway',
    },
    avatarPath: '',
    businessName: 'Lola\'s Lechon & Grill',
    email: 'roberto@lolaslechon.ph',
    name: { firstName: 'Roberto', lastName: 'Bautista', middleName: 'Ocampo' },
    phone: '09153334455',
  },
  {
    address: {
      barangay: 'St. Joseph',
      city: 'Manila',
      houseNumber: '102',
      region: 'NCR (Metro Manila)',
      street: 'Dimasalang Street',
    },
    avatarPath: '',
    businessName: 'The Daily Grind Cafe & Deli',
    email: 'elena.mercado@dailygrind.com',
    name: { firstName: 'Elena', lastName: 'Mercado', middleName: 'Villanueva' },
    phone: '09179990011',
  },
];

// 3. The Seeding Function
async function seedClients() {
  console.log('🌱 Starting to seed clients...');

  const batch = writeBatch(db);
  const clientsCollection = collection(db, 'clients');
  const now = Timestamp.now();

  mockClients.forEach((client) => {
    const docRef = doc(clientsCollection);

    batch.set(docRef, {
      address: client.address,
      avatarPath: client.avatarPath,
      businessName: client.businessName,
      createdAt: now,
      email: client.email,
      name: client.name,
      phone: client.phone,
    });
  });

  try {
    await batch.commit();
    console.log(`✅ Successfully seeded ${mockClients.length} clients!`);
  } catch (error) {
    console.error('❌ Error seeding clients:', error);
  }
}

seedClients();
