/// <reference types="node" />

// Seeds the products collection in the emulators, with pictures uploaded to
// the Storage emulator. Run with the emulators up:
//
//   npx tsx src/test/seedProducts.ts
//
// Each product gets a fixed document ID, so running it again overwrites the
// same documents instead of adding duplicates.
//
// Prices and shelf lives are placeholders. Shelf lives assume frozen storage.
//
// Products only: no inventory entries are created, so there are no inventory
// summaries and every product has no stock yet.
import type { Product } from 'shared/interfaces/firestore-collections';

import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { productConverter } from '../firebase/converters/collectionConverters';
import { auth, db, storage } from '../firebase/firebase';

type SeedProduct = Omit<Product, 'createdAt' | 'imageUrl'> & {
  docId: string;
  imageFile: string; // Relative to src/assets
};

const SEED_PRODUCTS: SeedProduct[] = [
  // Pork
  {
    category: 'Pork',
    description: 'Layered belly cut with skin on. Great for Lechon Kawali, Sinigang, or grilled Inihaw na Liempo.',
    docId: 'pork-belly-liempo',
    imageFile: 'pork/Pork_Belly_Liempo.avif',
    name: 'Pork Belly (Liempo)',
    price: 400,
    shelfLife: 120,
  },
  {
    category: 'Pork',
    description: 'Bone-in loin chops. Fry, grill, or bread them for Breaded Pork Chop.',
    docId: 'pork-chop',
    imageFile: 'pork/Pork_Chop.avif',
    name: 'Pork Chop',
    price: 360,
    shelfLife: 120,
  },
  {
    category: 'Pork',
    description: 'Lean shoulder cut, good for Menudo, Afritada, and Tocino.',
    docId: 'pork-kasim',
    imageFile: 'pork/Pork_Kasim.avif',
    name: 'Pork Kasim',
    price: 340,
    shelfLife: 120,
  },
  {
    category: 'Pork',
    description: 'Meaty spare ribs for Sinigang na Buto-Buto or barbecue ribs.',
    docId: 'pork-ribs',
    imageFile: 'pork/Pork_Ribs.avif',
    name: 'Pork Ribs',
    price: 330,
    shelfLife: 120,
  },

  // Beef
  {
    category: 'Beef',
    description: 'Short plate brisket that turns tender when slow-cooked. Ideal for Nilaga and Kare-Kare.',
    docId: 'beef-brisket',
    imageFile: 'beef/Beef_Brisket.avif',
    name: 'Beef Brisket',
    price: 450,
    shelfLife: 180,
  },
  {
    category: 'Beef',
    description: 'Bone-in shank with marrow, the classic cut for Bulalo.',
    docId: 'beef-shank',
    imageFile: 'beef/Beef_Shank.avif',
    name: 'Beef Bulalo',
    price: 420,
    shelfLife: 180,
  },
  {
    category: 'Beef',
    description: 'Well-marbled steak from the rib. Best seared or grilled to medium-rare.',
    docId: 'beef-ribeye',
    imageFile: 'beef/Ribeye_Steak.webp',
    name: 'Ribeye Steak',
    price: 1100,
    shelfLife: 180,
  },
  {
    category: 'Beef',
    description: 'Strip loin and tenderloin on one bone. A steakhouse favorite for the grill.',
    docId: 'beef-tbone',
    imageFile: 'beef/Tbone_Steak.avif',
    name: 'T-Bone Steak',
    price: 950,
    shelfLife: 180,
  },

  // Chicken
  {
    category: 'Chicken',
    description: 'Boneless, skinless breast. Lean and quick-cooking, good for stir-fries and fried fillets.',
    docId: 'chicken-breast-fillet',
    imageFile: 'chicken/Chicken_Breast_Fillet.avif',
    name: 'Chicken Breast Fillet',
    price: 260,
    shelfLife: 270,
  },
  {
    category: 'Chicken',
    description: 'Skin-on thigh and drumstick in one piece. Ideal for Tinola, Adobo, or Inasal.',
    docId: 'chicken-leg-quarter',
    imageFile: 'chicken/Chicken_Leg_Quarter.avif',
    name: 'Chicken Leg Quarter',
    price: 210,
    shelfLife: 270,
  },
  {
    category: 'Chicken',
    description: 'Juicy bone-in thighs that stay tender in stews, roasts, and the grill.',
    docId: 'chicken-thighs',
    imageFile: 'chicken/Chicken_Thighs.avif',
    name: 'Chicken Thighs',
    price: 230,
    shelfLife: 270,
  },
  {
    category: 'Chicken',
    description: 'Party-ready wings for frying, buffalo wings, or Chicken Adobo.',
    docId: 'chicken-wings',
    imageFile: 'chicken/Chicken_Wings.avif',
    name: 'Chicken Wings',
    price: 240,
    shelfLife: 270,
  },
];

const ASSETS_DIR = path.resolve(import.meta.dirname, '../assets');

// Reads the content type from the file's header, so an image with the wrong
// extension is still uploaded with the right type.
function getImageContentType(bytes: Uint8Array) {
  const header = Buffer.from(bytes.subarray(0, 12));

  if (header.toString('ascii', 4, 12) === 'ftypavif') {
    return 'image/avif';
  }
  if (header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  if (header[0] === 0xff && header[1] === 0xd8) {
    return 'image/jpeg';
  }
  if (header.toString('ascii', 1, 4) === 'PNG') {
    return 'image/png';
  }
  throw new Error('Unrecognized image format');
}

async function seedProducts() {
  await signInWithEmailAndPassword(auth, 'manager@email.com', 'managerPassword');

  for (const product of SEED_PRODUCTS) {
    const imageUrl = await uploadProductImage(product);
    const { docId, imageFile: _, ...productFields } = product;

    await setDoc(
      doc(db, collections.products, docId).withConverter(productConverter),
      {
        ...productFields,
        createdAt: Timestamp.now(),
        imageUrl,
      },
    );
    console.log(`Seeded ${productFields.name}`);
  }
}

async function uploadProductImage(product: SeedProduct) {
  const bytes = new Uint8Array(await readFile(path.join(ASSETS_DIR, product.imageFile)));
  const imageRef = ref(storage, `products/${product.docId}`);

  await uploadBytes(imageRef, bytes, { contentType: getImageContentType(bytes) });
  return getDownloadURL(imageRef);
}

await seedProducts();
process.exit(0);
