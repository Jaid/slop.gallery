# timbers

- light: `holly`, `maple`, `birdseyeMaple` (dotted with eyes), `spruce`, `hinoki`, `birch`, `beech`, `pear`, `olive` (wildly streaked), `zebrawood` (striped) and `pine` (knotty)
- golden to brown: `douglasFir`, `larch` (knotty), `oak` (flecked by its rays), `lacewood` (all rays), `iroko`, `chestnut`, `teak`, `ash`, `elm` and `cedar`
- red to purple: `cherry`, `yew`, `redwood`, `padauk`, `amboynaBurl`, `bubinga`, `mahogany`, `sapele` (ribbon-striped), `cocobolo` and `purpleheart`
- dark: `walnut`, `burlWalnut`, `pitchPine`, `rosewood`, `wenge`, `bogOak` and `ebony`

Make your own by spreading one:

```typescript
import type {Timber} from 'wood-materials'

import hsl from 'okhsl'
import {timbers} from 'wood-materials'

const smokedOak = {
  ...timbers.oak,
  title: 'Smoked oak',
  color: timbers.oak.color.with({
    light: hsl.integer(61, 47, 35),
    dark: hsl.integer(58, 48, 24),
  }),
  meander: 3,
} satisfies Timber
```

| Key | What it draws |
| --- | --- |
| `color` | everything the wood is painted with, see [colors](#colors) |
| `growth` | how its growth rings look: `'porous'` with a band of wide vessels every spring, like oak, `'soft'` with crisp, dark autumn lines, like pine, or `'even'`, by default, with fine lines, like walnut |
| `rings`, `meander` | how many growth rings lie on a meter of the log and how far they wander |
| `streaks` | how much runs of years differ in color, up to the wild bands of rosewood and cocobolo |
| `pores` | how strongly open pores stipple the surface |
| `rays` | the glossy flecks of quartersawn oak |
| `knots` | dark eyes the rings swirl round |
| `burl` | clusters of eyes warping the rings |

Rays, knots and burl cost a timber without them nothing, as the shader skips them.
