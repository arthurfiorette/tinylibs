---
'object-code': major
---

Hashes are now non-negative 53-bit integers instead of signed 32-bit ones. Every hash
changed, so persisted hashes will not match, and 32-bit database columns cannot store the
new ones.

- Fixed collisions between numbers with different decimals, like `1.1` and `1.9`, or that
  are 2^32 apart
- Fixed collisions between null prototype objects and between repeated references
- `ArrayBuffer`, `SharedArrayBuffer`, `DataView`, typed arrays and `Buffer` are hashed by
  their bytes
- `Blob`, `File` and `ReadableStream` are hashed by instance
- Removed the internal `seen` parameter from `hash()`
