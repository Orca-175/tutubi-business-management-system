import type { Product, ProductData } from 'shared/interfaces/firestore-collections';

import { collection, deleteDoc, doc, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { productConverter } from '../converters/collectionConverters';
import { db, storage } from '../firebase';

// What the product form fills in. The picture is uploaded separately.
export type ProductFields = Omit<Product, 'createdAt' | 'imageUrl'>;

export async function addProduct(fields: ProductFields, image: File) {
  const productRef = doc(collection(db, collections.products)).withConverter(productConverter);
  const imageUrl = await uploadProductImage(productRef.id, image);

  try {
    await setDoc(productRef, { ...fields, createdAt: Timestamp.now(), imageUrl });
  } catch (error) {
    await deleteProductImage(imageUrl);
    throw error;
  }
}

export async function deleteProduct(product: ProductData) {
  await deleteDoc(doc(db, collections.products, product.docId));
  await deleteProductImage(product.imageUrl);
}

// Keeps the current picture if a new one isn't given
export async function editProduct(product: ProductData, fields: ProductFields, newImage: File | null) {
  const productRef = doc(db, collections.products, product.docId).withConverter(productConverter);

  if (!newImage) {
    await updateDoc(productRef, fields);
    return;
  }

  const imageUrl = await uploadProductImage(product.docId, newImage);

  try {
    await updateDoc(productRef, { ...fields, imageUrl });
  } catch (error) {
    await deleteProductImage(imageUrl);
    throw error;
  }

  // Only once nothing uses it anymore
  await deleteProductImage(product.imageUrl);
}

// Only tidies up Storage, so a failure is logged instead of failing the
// change to the product, which has already been decided by then
async function deleteProductImage(imageUrl: string) {
  if (!imageUrl) {
    return;
  }

  try {
    await deleteObject(ref(storage, imageUrl));
  } catch (error) {
    console.error('Failed to delete an unused product picture:', error);
  }
}

// Each upload gets its own path instead of replacing the current picture, so
// the product still has a working picture if saving it fails
async function uploadProductImage(productId: string, image: File) {
  const imageRef = ref(storage, `products/${productId}-${Date.now()}`);

  await uploadBytes(imageRef, image, { contentType: image.type });
  return getDownloadURL(imageRef);
}
