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
const STRINGIFIED = 17;

const constructorHashes = new WeakMap<object, number>();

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
  if (val instanceof Date) {
    hasher.int(DATE);
    writeNumber(hasher, val.getTime());
    return;
  }

  if (val.constructor !== Object && !Array.isArray(val) && writeBinary(hasher, val)) {
    return;
  }

  const keys = Object.keys(val);
  const hasEntries = keys.length === 0 && typeof (val as any).entries === 'function';

  if (
    !hasEntries &&
    // Null prototype objects do not have a toString
    typeof val.toString === 'function' &&
    val.toString !== Object.prototype.toString &&
    val.toString !== Array.prototype.toString
  ) {
    hasher.int(STRINGIFIED);
    hasher.string(stringify(val));
    return;
  }

  const reference = hasher.seen.get(val);

  // Avoids infinite loops on circular references
  if (reference !== undefined) {
    hasher.int(REFERENCE);
    hasher.int(reference);
    return;
  }

  hasher.seen.set(val, hasher.seen.size);
  hasher.int(OBJECT);
  writeConstructor(hasher, val);

  if (hasEntries) {
    // Map, Set, FormData, URLSearchParams, etc.
    const pairs: [unknown, unknown][] = Array.from((val as any).entries());
    pairs.sort(sortPairsByKey);
    hasher.int(pairs.length);

    for (let i = 0; i < pairs.length; i++) {
      const [key, value] = pairs[i]!;
      write(hasher, key);
      write(hasher, value);
    }

    return;
  }

  keys.sort();
  hasher.int(keys.length);

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    hasher.string(key);
    write(hasher, val[key as keyof typeof val]);
  }
}

/** Returns false if the value is not binary data. */
function writeBinary(hasher: Hasher, val: object): boolean {
  if (ArrayBuffer.isView(val)) {
    // Reading the length or offset of a DataView over a detached buffer throws
    const length = val.buffer.byteLength && val.byteLength;

    hasher.int(BYTES);
    writeConstructor(hasher, val);
    hasher.bytes(val.buffer, length && val.byteOffset, length);
    return true;
  }

  // instanceof fails for values from other realms and for globals missing at runtime
  switch (Object.prototype.toString.call(val)) {
    case '[object ArrayBuffer]':
    case '[object SharedArrayBuffer]':
      hasher.int(BYTES);
      writeConstructor(hasher, val);
      hasher.bytes(val as ArrayBuffer, 0, (val as ArrayBuffer).byteLength);
      return true;

    case '[object Blob]':
    case '[object File]':
    case '[object ReadableStream]':
      hasher.int(INSTANCE);
      hasher.float(instanceId(val));
      return true;

    default:
      return false;
  }
}

/** Differentiates objects with the same contents but different types. */
function writeConstructor(hasher: Hasher, val: object): void {
  const type = val.constructor;

  // Null prototype objects or a property named constructor, which is written with its keys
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
