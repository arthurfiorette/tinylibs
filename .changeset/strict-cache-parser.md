---
'cache-parser': patch
---

Follow RFC 9111 more strictly:

- `=false` no longer disables `immutable` or restrictive directives such as `no-store` and
  `private`
- The first duplicate directive wins
- Quoted values are supported, including values with commas
- Durations only accept decimal digits and are capped at 2^31
- `tokenize()` rounds durations down to whole seconds
