/**
 * Equal keys must return 0 to keep the order of repeated FormData fields.
 *
 * Object keys also keep their order. Sorting them by content would hash nested
 * collections repeatedly and never end on circular ones.
 */
export function sortPairsByKey(a: [unknown, unknown], b: [unknown, unknown]) {
  let keyA = stringify(a[0]);
  let keyB = stringify(b[0]);

  // Keys like 1 and '1' only differ by their type
  if (keyA === keyB) {
    keyA = typeof a[0];
    keyB = typeof b[0];
  }

  return keyA === keyB ? 0 : keyA > keyB ? 1 : -1;
}

/** Handles values that cannot be converted to string, like null prototype objects. */
export function stringify(val: unknown): string {
  try {
    return String(val);
  } catch {
    return Object.prototype.toString.call(val);
  }
}

const instanceIds = new WeakMap<object, number>();

/**
 * Identifies objects whose contents cannot be read synchronously.
 *
 * Ids are random because hashes may be persisted, and a counter would repeat the same ids
 * in every process.
 */
export function instanceId(val: object): number {
  let id = instanceIds.get(val);

  if (id === undefined) {
    id = Math.random();
    instanceIds.set(val, id);
  }

  return id;
}
