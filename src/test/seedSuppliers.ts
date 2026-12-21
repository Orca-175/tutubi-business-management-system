// Seeds the suppliers collection. Run through seed.ts.
//
// Each supplier gets a fixed document ID, so running it again overwrites the
// same documents instead of adding duplicates.
import type { Supplier } from 'shared/interfaces/firestore-collections';

import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { fullNameToString } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { getCollectionConverter } from '../firebase/converters/collectionConverter';
import { db } from '../firebase/firebase';

type SeedSupplier = Omit<Supplier, 'createdAt' | 'ownerNameString'> & { docId: string };

export const SEED_SUPPLIERS = {
  beef: {
    address: {
      barangay: 'Plainview',
      city: 'Mandaluyong',
      houseNumber: '45',
      region: 'NCR',
      street: 'Boni Avenue',
    },
    businessName: 'Batangas Beef Traders',
    docId: 'seed-supplier-beef',
    email: 'orders@batangasbeef.example.com',
    ownerName: { firstName: 'Ramon', lastName: 'Villanueva', middleName: 'Cruz' },
    phone: '09171234502',
  },
  chicken: {
    address: {
      barangay: 'Malanday',
      city: 'Marikina',
      houseNumber: '8',
      region: 'NCR',
      street: 'Bayabas Street',
    },
    businessName: 'Bulacan Poultry Farms',
    docId: 'seed-supplier-chicken',
    email: 'orders@bulacanpoultry.example.com',
    ownerName: { firstName: 'Liza', lastName: 'Santos', middleName: 'Reyes' },
    phone: '09171234503',
  },
  pork: {
    address: {
      barangay: 'Barangka Drive',
      city: 'Mandaluyong',
      houseNumber: '112',
      region: 'NCR',
      street: 'Sierra Madre Street',
    },
    businessName: 'Rizal Pork Supply',
    docId: 'seed-supplier-pork',
    email: 'orders@rizalpork.example.com',
    ownerName: { firstName: 'Danilo', lastName: 'Mercado', middleName: '' },
    phone: '09171234501',
  },
} satisfies Record<string, SeedSupplier>;

export async function seedSuppliers() {
  for (const { docId, ...supplierFields } of Object.values(SEED_SUPPLIERS)) {
    await setDoc(
      doc(db, collections.suppliers, docId).withConverter(getCollectionConverter<Supplier>()),
      {
        ...supplierFields,
        createdAt: Timestamp.now(),
        ownerNameString: fullNameToString(supplierFields.ownerName),
      },
    );
    console.log(`Seeded supplier ${supplierFields.businessName}`);
  }
}
