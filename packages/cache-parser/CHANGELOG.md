# cache-parser

## 1.2.7

### Patch Changes

- Follow RFC 9111 and RFC 8246 more strictly:
  ([#521](https://github.com/arthurfiorette/tinylibs/issues/521))
  ([bbf071b](https://github.com/arthurfiorette/tinylibs/commit/bbf071b0f9d69019755784fe02e124086520b30a))

  - `=false` no longer disables `immutable` or restrictive directives such as `no-store`
    and `private`
  - The first duplicate directive wins
  - Quoted values are supported, including values with commas
  - Durations only accept decimal digits and are capped at 2^31. Invalid ones are
    `undefined`, including `max-age=`, which used to be `0`
  - Whitespace inside names and values is no longer removed, so `max-age=6 0` is ignored
  - `tokenize()` rounds durations down to whole seconds and caps them at 2^31

## 1.2.6

### Patch Changes

- Added OIDC publishing
  ([99e6d9f](https://github.com/arthurfiorette/tinylibs/commit/99e6d9f3fcf19f3e60aad92686b754da8a6f2533))
