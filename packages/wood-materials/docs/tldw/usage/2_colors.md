# colors

A `WoodColor` holds everything a wood is painted with. You mix it from three colors, in any form three takes, like a hex number:

```typescript
import {WoodColor} from 'wood-materials'

const color = new WoodColor({
  light: 0x9B_71_3F,
  dark: 0x6E_4A_26,
  ring: 0x44_2A_14,
  variation: 0.2,
})
```

| Key | What it paints |
| --- | --- |
| `light`, `dark` | the soft bands that run along the fibers |
| `ring` | the thin, dark lines between the growth rings, and in deeper shades the knots and the joints between boards or blocks |
| `variation` | how much the pieces cut from the wood differ in tone, 0.1 by default |

It never changes, but mixes other colors from itself:

- `color.with({light})` replaces some of its colors.
- `color.stained(stain)` puts a stain over the wood, which multiplies its colors, so it tints and darkens but never bleaches them.

```typescript
const stainedOak = {
  ...timbers.oak,
  color: timbers.oak.color.stained(0x8A_5A_3C),
}
```

The presets write their colors as whole OkHSL channels with [okhsl](https://npmjs.com/package/okhsl).
