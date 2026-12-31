import { Hasher } from './hasher';
import { instanceId, sortPairsByKey, stringify } from './util';

// Written before each value so different types never share the same sequence
const UNDEFINED = 1;
const NULL = 2;
const TRUE = 3;
const FALSE = 4;
const INTEGER = 5;
const FLOAT = 6;
const NAN = 7;
const STRING = 8;
const BIGINT = 9;
const SYMBOL = 10;
const FUNCTION = 11;
const DATE = 12;
const BYTES = 13;
const INSTANCE = 14;
const REFERENCE = 15;
const OBJECT = 16;
const ARRAY = 17;
const COLLECTION = 18;
const STRINGIFIED = 19;

const constructorHashes = new WeakMap<object, number>();

/**
 * Hashes a given value into a number.
 *
 * This function accepts **ANY** kind of value, like `functions`, `classes`, `objects` and
 * so on.
 *
 * **Note**: Symbols uniqueness are not guaranteed, as they are transformed to strings.
 *
 * **Note**: `Blob`, `File`, `Promise`, `Request`, `Response` and web streams cannot be
 * read synchronously, so they are hashed by instance. Their hashes are different in each
 * process.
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
  switch (typeof val) {
    case 'undefined':
      hasher.int(UNDEFINED);
      break;

    case 'boolean':
      hasher.int(val ? TRUE : FALSE);
      break;

    case 'number':
      writeNumber(hasher, val);
      break;

    case 'string':
      hasher.int(STRING);
      hasher.string(val);
      break;

    case 'bigint':
      hasher.int(BIGINT);
      hasher.string(stringify(val));
      break;

    case 'symbol':
      hasher.int(SYMBOL);
      hasher.string(stringify(val));
      break;

    case 'function':
      hasher.int(FUNCTION);
      hasher.string(stringify(val));
      break;

    default:
      if (val === null) {
        hasher.int(NULL);
      } else {
        writeObject(hasher, val as object);
      }
  }
}

function writeNumber(hasher: Hasher, val: number): void {
  // Also makes -0 equal to 0
  if ((val | 0) === val) {
    hasher.int(INTEGER);
    hasher.int(val);
  } else if (Number.isNaN(val)) {
    // NaN has many bit representations
    hasher.int(NAN);
  } else {
    hasher.int(FLOAT);
    hasher.float(val);
  }
}

function writeObject(hasher: Hasher, val: object): void {
  const isArray = Array.isArray(val);

  if (!isArray && val.constructor !== Object && writeNative(hasher, val)) {
    return;
  }

  const keys = Object.keys(val);
  const hasEntries =
    !isArray &&
    typeof (val as any).entries === 'function' &&
    // Other classes with fields may have an unrelated entries method
    (keys.length === 0 || isCollection(val));

  if (!isArray && !hasEntries && hasCustomToString(val)) {
    hasher.int(STRINGIFIED);
    writeConstructor(hasher, val);
    hasher.string(stringify(val));
    return;
  }

  hasher.seen ??= new Map();
  const reference = hasher.seen.get(val);

  // Avoids infinite loops on circular references
  if (reference !== undefined) {
    hasher.int(REFERENCE);
    hasher.int(reference);
    return;
  }

  hasher.seen.set(val, hasher.seen.size);
  hasher.int(isArray ? ARRAY : hasEntries ? COLLECTION : OBJECT);
  writeConstructor(hasher, val);

  if (isArray) {
    // Holes at the end do not have keys
    hasher.int(val.length);
  } else if (hasEntries) {
    // Map, Set, FormData, URLSearchParams, etc.
    const pairs: [unknown, unknown][] = Array.from((val as any).entries());
    pairs.sort(sortPairsByKey);
    hasher.int(pairs.length);

    for (let i = 0; i < pairs.length; i++) {
      const [key, value] = pairs[i]!;
      write(hasher, key);
      write(hasher, value);
    }
  }

  keys.sort();
  hasher.int(keys.length);

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    hasher.string(key);
    write(hasher, val[key as keyof typeof val]);
  }
}

/** Writes built-in objects that hide their contents. Returns false for any other value. */
function writeNative(hasher: Hasher, val: object): boolean {
  if (ArrayBuffer.isView(val)) {
    hasher.int(BYTES);
    writeConstructor(hasher, val);

    try {
      hasher.bytes(new DataView(val.buffer, val.byteOffset, val.byteLength));
    } catch {
      // The buffer was detached or became smaller than the view
      hasher.int(NULL);
    }

    return true;
  }

  // Tags can be faked by proxies and classes, which throw when used as the real object
  try {
    // instanceof fails for values from other realms and for globals missing at runtime
    switch (Object.prototype.toString.call(val)) {
      case '[object Date]': {
        const time = Date.prototype.getTime.call(val);
        hasher.int(DATE);
        writeConstructor(hasher, val);
        writeNumber(hasher, time);
        return true;
      }

      case '[object ArrayBuffer]':
      case '[object SharedArrayBuffer]': {
        const view = new DataView(val as ArrayBuffer);
        hasher.int(BYTES);
        writeConstructor(hasher, val);
        hasher.bytes(view);
        return true;
      }

      case '[object Blob]':
      case '[object File]':
      case '[object Promise]':
      case '[object ReadableStream]':
      case '[object Request]':
      case '[object Response]':
      case '[object WritableStream]':
        hasher.int(INSTANCE);
        hasher.float(instanceId(val));
        return true;
    }
  } catch {}

  return false;
}

/** Other classes may have methods with the same names that do not return pairs. */
function isCollection(val: object): boolean {
  // These methods throw for any other object, but accept the ones from other realms
  try {
    Map.prototype.has.call(val, undefined);
    return true;
  } catch {}

  try {
    Set.prototype.has.call(val, undefined);
    return true;
  } catch {}

  // May be missing at runtime or polyfilled
  try {
    const tag = Object.prototype.toString.call(val);
    return tag === '[object FormData]' || tag === '[object Headers]';
  } catch {
    return false;
  }
}

/** Null prototype objects do not have a toString. */
function hasCustomToString(val: object): boolean {
  const method = val.toString;

  if (
    typeof method !== 'function' ||
    method === Object.prototype.toString ||
    method === Array.prototype.toString
  ) {
    return false;
  }

  // Objects from other realms, like iframes and node:vm, have another Object.prototype
  let root = Object.getPrototypeOf(val);

  for (let next = root; next; next = Object.getPrototypeOf(next)) {
    root = next;
  }

  return root?.toString !== method;
}

/** Differentiates objects with the same contents but different types. */
function writeConstructor(hasher: Hasher, val: object): void {
  // Read from the prototype because the object may have its own constructor property
  const type = Object.getPrototypeOf(val)?.constructor;

  if (typeof type !== 'function') {
    hasher.int(UNDEFINED);
    return;
  }

  let typeHash = constructorHashes.get(type);

  // Cached because the source code of a class is usually much larger than its instances
  if (typeHash === undefined) {
    typeHash = hash(type);
    constructorHashes.set(type, typeHash);
  }

  hasher.int(FUNCTION);
  hasher.float(typeHash);
}
