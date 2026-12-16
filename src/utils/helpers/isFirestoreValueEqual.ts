import { Timestamp } from 'firebase/firestore';

// Deeply compares two values read from or written to Firestore. Timestamps are
// compared by the time they hold, since two Timestamp objects for the same
// time aren't === to each other.
export function isFirestoreValueEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Timestamp || b instanceof Timestamp) {
    return a instanceof Timestamp && b instanceof Timestamp && a.isEqual(b);
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => isFirestoreValueEqual(item, b[index]))
    );
  }

  if (isPlainObject(a) && isPlainObject(b)) {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);

    return (
      aKeys.length === bKeys.length &&
      aKeys.every(key => Object.hasOwn(b, key) && isFirestoreValueEqual(a[key], b[key]))
    );
  }

  return Object.is(a, b);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
