# object-code

## 3.0.0

### Major Changes

- Hashes are now non-negative 53-bit integers instead of signed 32-bit ones. Every hash
  changed, so persisted hashes will not match, and 32-bit database columns cannot store
  the new ones. ([#518](https://github.com/arthurfiorette/tinylibs/pull/518))

  - Fixed collisions between numbers with different decimals, like `1.1` and `1.9`, or
    that are 2^32 apart
  - Fixed collisions between null prototype objects and between repeated references
  - `ArrayBuffer`, `SharedArrayBuffer`, `DataView`, typed arrays and `Buffer` are hashed
    by their bytes
  - Fixed collisions between objects from other realms, like iframes and `node:vm`
  - Fixed collisions between different classes with the same `toString()` result, between
    arrays with holes at the end and between Maps or Sets with fields
  - `Blob`, `File`, `Promise`, `Request`, `Response`, `ReadableStream` and
    `WritableStream` are hashed by instance
  - Removed the internal `seen` parameter from `hash()`

## 2.0.0

### Major Changes

- Support for FormData and improvements to the hashing algorithm. Breaking change since
  the ([#452](https://github.com/arthurfiorette/tinylibs/issues/452))
  ([5f2175a](https://github.com/arthurfiorette/tinylibs/commit/5f2175a34595dea6175ae436bb5000f93c9ddb41))
  same object may produce a different hash after this update.

## 1.3.4

### Patch Changes

- Added OIDC publishing
  ([99e6d9f](https://github.com/arthurfiorette/tinylibs/commit/99e6d9f3fcf19f3e60aad92686b754da8a6f2533))
