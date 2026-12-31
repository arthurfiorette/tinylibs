export const getTag = (val: unknown): string => Object.prototype.toString.call(val);

/** Equal keys must return 0 to keep the order of repeated FormData fields. */
export function sortPairsByKey(a: [unknown, unknown], b: [unknown, unknown]) {
  const keyA = stringify(a[0]);
  const keyB = stringify(b[0]);

  return keyA === keyB ? 0 : keyA > keyB ? 1 : -1;
}

/** Handles values that cannot be converted to string, like null prototype objects. */
export function stringify(val: unknown): string {
  try {
    return String(val);
  } catch {
    return getTag(val);
  }
}

const cache = new WeakMap<object, number>();

/** Creates a number for the object only once. */
export function memoize(val: object, create: (val: object) => number): number {
  let result = cache.get(val);

  if (result === undefined) {
    result = create(val);
    cache.set(val, result);
  }

  return result;
}
