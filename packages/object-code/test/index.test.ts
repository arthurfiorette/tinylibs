import { hash } from '../src';
import { values } from './values';

it('supports all values', () => {
  const hashes = new Map();

  for (const value of values) {
    if (hashes.has(hash(value))) {
      console.log(value, hashes.get(hash(value)));
    }

    hashes.set(hash(value), value);
  }

  expect(hashes.size).toBe(values.length);
});

it('returns non-negative safe integers', () => {
  for (const val of values) {
    expect(Number.isSafeInteger(hash(val))).toBe(true);
    expect(hash(val)).toBeGreaterThanOrEqual(0);
  }
});

it('does not collide on similar objects', () => {
  const hashes = new Set<number>();

  for (let page = 0; page < 200; page++) {
    for (let size = 0; size < 1000; size++) {
      hashes.add(hash({ url: '/items', params: { page, size } }));
    }
  }

  expect(hashes.size).toBe(200_000);
});

it('hashes equal bytes equally at any offset', () => {
  const bytes = [1, 2, 3, 4, 5, 6, 7];
  const unaligned = new Uint8Array([0, ...bytes, 0]).subarray(1, 8);

  expect(hash(unaligned)).toBe(hash(new Uint8Array(bytes)));
});

it('ignores the order of keys', () => {
  expect(hash({ a: 1, b: { c: 2, d: 3 } })).toBe(hash({ b: { d: 3, c: 2 }, a: 1 }));
  expect(hash(new Set([1, '1', 2]))).toBe(hash(new Set([2, '1', 1])));
});

it('does not throw on unusable or fake native objects', () => {
  const detached = new ArrayBuffer(8);
  const detachedViews = [new Uint8Array(detached, 4), new DataView(detached, 4)];
  structuredClone(detached, { transfer: [detached] });

  // Resizable buffers are not in the configured typescript lib
  const resizable = new (ArrayBuffer as any)(8, { maxByteLength: 16 });
  const outOfBounds = [new Uint8Array(resizable, 4, 4), new DataView(resizable, 4, 4)];
  resizable.resize(2);

  const values = [
    detached,
    ...detachedViews,
    ...outOfBounds,
    new Proxy(new ArrayBuffer(2), {}),
    ArrayBuffer.prototype,
    new (class {
      [Symbol.toStringTag] = 'ArrayBuffer';
    })(),
    new (class {
      get [Symbol.toStringTag](): string {
        throw new Error();
      }
    })()
  ];

  for (const val of values) {
    expect(() => hash(val)).not.toThrow();
  }
});

it('does not repeat blob hashes between processes', () => {
  const hashes = new Set<number>();

  for (let i = 0; i < 2; i++) {
    jest.isolateModules(() => {
      hashes.add(require('../src').hash(new Blob(['x'])));
    });
  }

  expect(hashes.size).toBe(2);
});

it('respects the order of repeated FormData fields', () => {
  const build = (...entries: [string, string][]) => {
    const form = new FormData();
    for (const [key, value] of entries) form.append(key, value);
    return hash(form);
  };

  const expected = build(['a', '1'], ['a', '2'], ['b', '3']);

  expect(build(['b', '3'], ['a', '1'], ['a', '2'])).toBe(expected);
  expect(build(['a', '2'], ['a', '1'], ['b', '3'])).not.toBe(expected);
});

it('expects the same return for the same call', () => {
  for (const val of values) {
    expect(hash(val)).toBe(hash(val));
  }
});

it('tests for circular references', () => {
  const obj = {} as { a: unknown };
  obj.a = obj;

  expect(hash(obj)).toBe(hash(obj));
});

it('should hash FormData with different contents differently', () => {
  const form1 = new FormData();
  form1.append('a', '1');
  const hash1 = hash(form1);

  const form2 = new FormData();
  form2.append('a', '1');
  form2.append('b', '2');
  const hash2 = hash(form2);

  const form3 = new FormData();
  form3.append('b', '2');
  form3.append('a', '1');
  const hash3 = hash(form3);

  expect(hash1).not.toBe(hash2);
  // hash2 and hash3 should be equal because keys are sorted
  expect(hash2).toBe(hash3);
});

it('should hash identical FormData consistently', () => {
  const form1 = new FormData();
  form1.append('a', '1');
  form1.append('b', '2');

  const form2 = new FormData();
  form2.append('a', '1');
  form2.append('b', '2');

  expect(hash(form1)).toBe(hash(form2));
});
