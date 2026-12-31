/* eslint-disable */
/* istanbul ignore file */

import { URLSearchParams } from 'node:url';
import { runInNewContext } from 'node:vm';
import { hash } from '../src';

const repeatedA = { a: 1 };
const repeatedB = { b: 1 };

/** All values in this array MUST return an different hashcode. */
export const values = [
  // Symbols
  Symbol(),
  Symbol(123),
  Symbol('asd'),

  // strings
  '',
  "''",
  'null',
  "'null'",
  'false',
  "'false'",
  'some-string',
  'true',
  "'true'",
  '0',
  "'0'",
  '1',
  "'1'",
  'void 0',
  "'void 0'",
  'undefined',
  "'undefined'",

  // Literals
  null,
  false,
  -123,
  true,
  Number.NEGATIVE_INFINITY,
  Number.NaN,
  0,
  void 0, // undefined
  1,
  Number.POSITIVE_INFINITY,
  3479865453234234234234234287654246345634563454523452345e252,
  -3479865453234234234234234287654246345634563454523452345e252,

  // Functions

  { a: () => {} },
  { b: () => {} },
  { b: (_b: any) => {} },
  (_c: any) => {},
  (_b: any) => {},
  (a: any) => a,
  (b: any) => b,
  function withName() {},
  function Asd() {},
  () => {},
  { lambda: () => {} },
  { lam2da: () => {} },

  // Objects

  { a: 1, b: 2 },
  { a: 'asd1', b: 'asd1' },
  { a: 'asd1', b: 'asd' },
  '{"a":"asd","b":"asd"}',
  {},
  { a: {}, b: {} },
  {
    valueOf() {
      return 1;
    }
  },
  {
    valueOf() {
      return 2;
    }
  },
  {
    valueOf: () => 2
  },
  {
    valueOf: () => {
      return 2;
    }
  },
  { url: 12 },
  { headers: 12 },
  { headers: 122 },
  { headers: '122' },
  { headers: { accept: 'text/plain' } },
  { payload: [0, 1, 2, 3], headers: [{ a: 'b' }] },

  // Arrays
  [],
  [{ a: 1 }, 123],
  [0, 1, 2, 3],
  [1, 23, 4],
  [1, 2],
  [2, 1],
  { 0: 0, 1: 1, 2: 2, 3: 3 },
  { 0: 0, 1: 1, 2: 2, 3: 3, length: 4 },
  { 0: 0, 1: 1, 2: 2, 3: 3, length: 5 },

  // Dates
  new Date(1),
  new Date(2),
  new Date(3),
  new Date(2019, 5, 28),
  new Date(1988, 5, 9),
  { a: new Date(1) },
  { a: new Date(2) },
  { a: new Date(3) },

  // Regex
  /some-regex/,
  /other-regex/,

  // Classes
  class {
    a = 1;
  },
  class {},
  class Asd {},
  new (class {
    a = 1;
  })(),
  new (class {})(),
  new (class Asd {})(),

  //@ts-expect-error
  new (function () {})(),
  //@ts-expect-error
  new (function (this: any) {
    this.a = 1;
  })(),
  //@ts-expect-error
  new (function () {
    //@ts-expect-error
    const a = 1;
  })(),
  //@ts-expect-error
  new (function Asd() {})(),

  // Bigint
  BigInt('9007199254740991'),
  9007199254740991,

  // Objects
  new URLSearchParams({ a: '1' }),
  new URLSearchParams({ b: '1' }),
  new URLSearchParams({ a: '1', b: '1' }),
  Buffer.from('asd'),
  Buffer.from('asd1'),
  Object.create(null),

  // Map
  (() => {
    const m = new Map();
    m.set('a', '1');
    return m;
  })(),
  (() => {
    const m = new Map();
    m.set('b', '1');
    return m;
  })(),
  (() => {
    const m = new Map();
    m.set('a', '1');
    m.set('b', '2');
    return m;
  })(),

  // Set
  new Set(['a']),
  new Set(['b']),
  new Set(['a', 'b']),

  // FormData
  (() => {
    const fd = new FormData();
    fd.append('a', '1');
    return fd;
  })(),
  (() => {
    const fd = new FormData();
    fd.append('b', '1');
    return fd;
  })(),
  (() => {
    const fd = new FormData();
    fd.append('a', '1');
    fd.append('b', '2');
    return fd;
  })(),
  ...['x', 'y'].map((content) => {
    const fd = new FormData();
    fd.append('file', new File([content], 'a.txt'));
    return fd;
  }),

  // Numbers that are equal when truncated to 32 bits
  1.1,
  1.9,
  1 + 2 ** 32,
  { lat: 1.1 },
  { lat: 1.9 },

  // Null prototype objects
  Object.assign(Object.create(null), { a: 1 }),
  Object.assign(Object.create(null), { a: 2 }),

  {
    toString() {
      throw new Error();
    }
  },

  // Repeated references
  [repeatedA, repeatedB, repeatedA],
  [repeatedA, repeatedB, repeatedB],

  // Binary, the last ones are invalid UTF-8
  new Uint8Array([1]),
  new Uint8Array([2]),
  new Uint8Array([1, 0]),
  new Uint8Array([1, 2, 3, 4, 5]),
  new Uint8Array([1, 2, 3, 4, 6]),
  new Int8Array([1]),
  new Uint8Array([1]).buffer,
  new Uint8Array([2]).buffer,
  new SharedArrayBuffer(1),
  new SharedArrayBuffer(2),
  new DataView(new Uint8Array([1]).buffer),
  new DataView(new Uint8Array([2]).buffer),
  Buffer.from([0xff]),
  Buffer.from([0xfe]),

  // Contents that cannot be read synchronously
  new Blob(['x']),
  new Blob(['y']),
  { file: new Blob(['x']) },
  { file: new Blob(['y']) },
  new File(['x'], 'a.txt'),
  new File(['y'], 'a.txt'),
  new Blob(['x']).stream(),
  new Blob(['y']).stream(),
  new Request('http://a/'),
  new Request('http://b/'),
  new Response('a'),
  new Response('b'),
  Promise.resolve(1),
  Promise.resolve(2),
  new WritableStream(),
  new WritableStream(),

  // Objects from other realms
  runInNewContext('({ user: 1 })'),
  runInNewContext('({ user: 2 })'),
  runInNewContext('[[1], 2]'),
  runInNewContext('[1, [2]]'),
  runInNewContext('new Date(4)'),
  runInNewContext('new Date(5)'),
  runInNewContext('Object.assign(new Map([[1, 3]]), { field: 1 })'),
  runInNewContext('Object.assign(new Map([[1, 4]]), { field: 1 })'),
  runInNewContext('Object.assign(new Set([1]), { field: 1 })'),
  runInNewContext('Object.assign(new Set([2]), { field: 1 })'),

  // Same time as another date
  new (class extends Date {})(1),

  // Has unrelated collection methods
  { field: 1, has: () => true, entries: () => [1] },
  {
    field: 1,
    entries: () => [1],
    get [Symbol.toStringTag](): string {
      throw new Error();
    }
  },

  // Same string representation
  new Number(1),
  new String('1'),
  ['ab', 'c'],
  ['a', 'bc'],

  // Collections with fields
  Object.assign(new Map([[1, 1]]), { field: 1 }),
  Object.assign(new Map([[1, 2]]), { field: 1 }),
  Object.assign(new Map([[1, 2]]), { field: 2 }),
  ...['1', '2'].map((value) => {
    const fd = new FormData();
    fd.append('a', value);
    return Object.assign(fd, { field: 1 });
  }),
  Object.assign(new Headers({ a: '1' }), { field: 1 }),
  Object.assign(new Headers({ a: '2' }), { field: 1 }),

  // Array holes
  new Array(1),
  new Array(2),

  { constructor: 1 },
  Object.assign(Object.create(null), { constructor: 1 })
];

// Adds self reference
values.push(values);

// Also adds its own serialized versions
for (const val of [...values]) {
  values.push(hash(val));
}
