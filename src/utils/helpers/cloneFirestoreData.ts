/* eslint-disable @typescript-eslint/no-explicit-any */
import { Timestamp } from 'firebase/firestore';

export function cloneFirestoreData(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;

  // Reconstruct Timestamps
  if (obj instanceof Timestamp) {
    return new Timestamp(obj.seconds, obj.nanoseconds);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => cloneFirestoreData(item));
  }

  const cloned: any = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      cloned[key] = cloneFirestoreData(obj[key]);
    }
  }
  return cloned;
}

