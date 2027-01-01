import { Hasher } from './hasher';
import { getTag, memoize, sortPairsByKey, stringify } from './util';

// Written before each value so different types never share the same sequence
const INTEGER = 1;
const FLOAT = 2;
const STRING = 3;
const PRIMITIVE = 4;
const DATE = 5;
const BYTES = 6;
const INSTANCE = 7;
const REFERENCE = 8;
const OBJECT = 9;
const COLLECTION = 10;
const STRINGIFIED = 11;

/**
 * Hashes a given value into a number.
 *
 * This function accepts **ANY** kind of value, like `functions`, `classes`, `objects` and
 * so on.
 *
 * **Note**: Symbols uniqueness are not guaranteed, as they are transformed to strings.
 *
 * **Note**: `Blob`, `File` and `ReadableStream` contents cannot be read synchronously, so
 * they are hashed by instance. Their hashes are different in each process.
 *
 * @example
 *
 * ```ts
 * class B {}
 *
 * const bHash = hash(B);
 * const bInstanceHash = hash(new B());
 * const bArrayHash = hash([B, new B(), new B(), { b: new B() }]);
 * const bBuilderHash = hash(() => B);
 * const bFactoryHash = hash(() => new B());
 * ```
 *
 * @param val The value to be hashed
 * @returns A non-negative safe integer (53 bits) from the provided value
 * @see https://tinylibs.js.org/packages/object-code/
 */
export function hash(val: unknown): number {
  const hasher = new Hasher();
  write(hasher, val);
  return hasher.digest();
}

function write(hasher: Hasher, val: unknown): void {
  if (typeof val === 'string') {
    hasher.int(STRING);
    hasher.string(val);
  } else if (typeof val === 'number') {
    writeNumber(hasher, val);
  } else if (typeof val === 'object' && val) {
    writeObject(hasher, val);
  } else {
    hasher.int(PRIMITIVE);
    hasher.string(typeof val);
    hasher.string(stringify(val));
  }
}

function writeNumber(hasher: Hasher, val: number): void {
  // Also makes -0 equal to 0
  if ((val | 0) === val) {
    hasher.int(INTEGER);
    hasher.int(val);
  } else {
    hasher.int(FLOAT);
    // NaN has many bit representations, and 0 is always an integer
    hasher.float(val || 0);
  }
}

function writeObject(hasher: Hasher, val: object): void {
  const isArray = Array.isArray(val);

  if (!isArray && val.constructor !== Object && writeNative(hasher, val)) {
    return;
  }

  const keys = Object.keys(val);
  const hasEntries =
    !isArray && !keys.length && typeof (val as any).entries === 'function';

  if (!isArray && !hasEntries && val.toString !== Object.prototype.toString) {
    const string = stringify(val);

    // Default result, from null prototype objects or another realm
    if (!string.startsWith('[object ')) {
      hasher.int(STRINGIFIED);
      writeConstructor(hasher, val);
      hasher.string(string);
      return;
    }
  }

  hasher.seen ||= new Map();
  const reference = hasher.seen.get(val);

  // Avoids infinite loops on circular references
  if (reference !== undefined) {
    hasher.int(REFERENCE);
    hasher.int(reference);
    return;
  }

  hasher.seen.set(val, hasher.seen.size);
  hasher.int(hasEntries ? COLLECTION : OBJECT);
  writeConstructor(hasher, val);

  if (hasEntries) {
    // Map, Set, FormData, URLSearchParams, etc.
    const pairs: [unknown, unknown][] = Array.from((val as any).entries());
    hasher.int(pairs.length);

    pairs.sort(sortPairsByKey).forEach((pair) => {
      write(hasher, pair[0]);
      write(hasher, pair[1]);
    });

    return;
  }

  if (isArray) {
    // Holes at the end do not have keys
    hasher.int(val.length);
  } else {
    keys.sort();
  }

  hasher.int(keys.length);

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    hasher.string(key);
    write(hasher, val[key as keyof typeof val]);
  }
}

/** Writes built-in objects that hide their contents. Returns false for any other value. */
function writeNative(hasher: Hasher, val: any): boolean {
  // Detached buffers and objects with a fake tag throw before anything is written
  try {
    // instanceof fails for values from other realms and for globals missing at runtime
    const tag = getTag(val);
    const isView = ArrayBuffer.isView(val);

    if (tag === '[object Date]') {
      const time = val.getTime();
      hasher.int(DATE);
      writeConstructor(hasher, val);
      writeNumber(hasher, time);
    } else if (isView || tag.endsWith('ArrayBuffer]')) {
      const view = new DataView(
        isView ? val.buffer : val,
        val.byteOffset,
        val.byteLength
      );
      hasher.int(BYTES);
      writeConstructor(hasher, val);
      hasher.bytes(view);
    } else if (/ (Blob|File|ReadableStream)]/.test(tag)) {
      hasher.int(INSTANCE);
      // A counter would repeat the same ids in every process, but hashes may be persisted
      hasher.float(memoize(val, Math.random));
    } else {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/** Differentiates objects with the same contents but different types. */
function writeConstructor(hasher: Hasher, val: object): void {
  // Read from the prototype because the object may have its own constructor property
  const type = Object.getPrototypeOf(val)?.constructor;

  // Memoized because the source code of a class is usually much larger than its instances
  hasher.float(typeof type === 'function' ? memoize(type, hash) : 0);
}
