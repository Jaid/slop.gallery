# rolldown-plugin-bake-okhsl

Replace [okhsl](https://github.com/Jaid/okhsl) integer colors known at build time with the packed sRGB values they return, through `babel-plugin-bake-okhsl` and `@rolldown/plugin-babel`. A palette authored in OkHSL then ships as plain numbers:

```typescript
import hsl from 'okhsl'

export const paint = hsl.integer(346, 86, 67) // → 15887292
```

## Rolldown

```typescript
import {defineConfig} from 'rolldown'
import bakeOkhsl from 'rolldown-plugin-bake-okhsl'

export default defineConfig({
  input: 'src/main.ts',
  plugins: [bakeOkhsl()],
  output: {dir: 'dist', format: 'es'},
})
```

## Vite

```typescript
import {defineConfig} from 'vite'
import bakeOkhsl from 'rolldown-plugin-bake-okhsl'

export default defineConfig({
  plugins: [bakeOkhsl()],
})
```

Only modules importing `okhsl` or `okhsl/integer` go through Babel. The gallery only bakes in production builds, so development keeps the calls readable.

## Calls

Every import that reaches okhsl’s `integer` counts, and shadowed names are left alone:

```typescript
import hsl, * as namespace from 'okhsl'
import {integer, okhsl} from 'okhsl'
import pack from 'okhsl/integer'

hsl.integer(346, 86, 67)
hsl['integer'](346, 86, 67)
integer(346, 86, 67)
okhsl.integer(346, 86, 67)
namespace.integer(346, 86, 67)
namespace.default.integer(346, 86, 67)
pack(346, 86, 67)
```

All of okhsl’s input forms bake, as long as every argument is known at build time:

```typescript
hsl.integer(346, 86, 67, 50) // positional channels and alpha
hsl.integer(213) // left-out channels default as at runtime
hsl.integer([346, 86, 67] as const, 50) // tuples, also with holes and spread
hsl.integer({h: 346, s: 86, l: 67}) // objects, also with computed keys and spread
hsl.integer({...base, l: hue > 180 ? 40 : 60}) // anything Babel can evaluate
```

Arguments may also come from bindings declared further up in the same module, like `const hue = 346`. A binding holding an array or object only counts as long as nothing could change it before the call: when it is not exported and every reference to it only hands it on to okhsl, either as an argument or within another such binding.

Calls stay for runtime when an argument is dynamic, when evaluating it would drop a side effect or when okhsl would throw for it, like for `Infinity` or a tuple of four channels. An okhsl import that baking left unused is removed.
