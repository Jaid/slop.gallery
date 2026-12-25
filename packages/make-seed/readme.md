# make-seed

`makeSeed()` returns a uniformly random unsigned 32-bit integer from Web Crypto. Pass an input for a repeatable seed instead.

```ts
import makeSeed from 'make-seed'

makeSeed(42)                 // 42
makeSeed('4294967297')       // 1
makeSeed('Hanover')          // 1733875327, always the same seed for this text
makeSeed(Uint8Array.of(42))  // always the same seed for these bytes
```

The same seed comes in other forms from paths of their own:

| Import | Seed | `makeSeed('Hanover')` |
| --- | --- | --- |
| `make-seed` | an unsigned 32-bit integer, 0–4 294 967 295 | `1733875327` |
| `make-seed/uint16` | its lower half, 0–65 535 | `54911` |
| `make-seed/bytes` | its 4 bytes as a `Uint8Array`, the lowest first | `7f d6 58 67` |

0 is a seed like any other, so check for a missing one with `??` or `=== undefined`.

Integers keep their low 32 bits, so they wrap every 4 294 967 296 values. Signed decimal integer strings wrap exactly, even when too large for a JavaScript `number`. Other text, non-integer numbers and bytes (`Uint8Array` or `ArrayBuffer`) are hashed with MurmurHash3 (x86, 32-bit), whose result is the seed. Text is hashed as UTF-8 and a non-integer number as its text, so `2.5` gives the seed of `'2.5'`. Text and bytes use different hash seeds, so a string never stands in for its own UTF-8 bytes. A byte view uses only the bytes it covers.

Hashing every 16-bit sequence draws at least 32 768 different uint16 seeds, and hashing every 24-bit sequence draws every uint16 seed at least 128 times. Tests require both of any hash.

Hashed seeds are pinned by a test, as whatever was built from them relies on them, so an update that changes them is a breaking one.
