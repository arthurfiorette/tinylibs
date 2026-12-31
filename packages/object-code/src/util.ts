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
