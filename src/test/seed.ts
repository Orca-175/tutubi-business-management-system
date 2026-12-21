/// <reference types="node" />

// Seeds the emulators with products, suppliers and inventory. Run with the
// emulators up and the functions built (npm --prefix functions run build):
//
//   npx tsx src/test/seed.ts
//
// To keep the data, export it to the folder `npm run emulators` imports from:
//
//   firebase emulators:export src/test/new-emulator-data
import { signInWithEmailAndPassword } from 'firebase/auth';

import { auth } from '../firebase/firebase';
import { assertInventoryNotSeeded, seedInventory } from './seedInventory';
import { seedProducts } from './seedProducts';
import { seedSuppliers } from './seedSuppliers';

// The admin account in src/test/new-emulator-data
await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

await assertInventoryNotSeeded();

await seedProducts();
await seedSuppliers();
await seedInventory();

console.log('Done');
process.exit(0);
