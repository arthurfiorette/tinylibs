---
'cache-parser': patch
---

Follow RFC 9111 and RFC 8246 more strictly:

- `=false` no longer disables `immutable` or restrictive directives such as `no-store` and
  `private`
- The first duplicate directive wins
- Quoted values are supported, including values with commas
- Durations only accept decimal digits and are capped at 2^31. Invalid ones are
  `undefined`, including `max-age=`, which used to be `0`
- Whitespace inside names and values is no longer removed, so `max-age=6 0` is ignored
- `tokenize()` rounds durations down to whole seconds and caps them at 2^31
