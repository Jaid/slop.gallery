# boards

`boards` lays staggered courses by world position, so separate meshes continue each other’s joints and one material can line a whole room.

```typescript
import WoodMaterial, {timbers} from 'wood-materials'

const floor = new WoodMaterial({
  timber: timbers.oak,
  roughness: 0.6,
}, {
  boards: {
    width: 0.19,
    length: [1.5, 2.8], // the shortest and the longest board
  },
})
```

- `angle` is which way the boards run on floors, ceilings and slopes, in radians: along x at 0, by default, along z at π/2 and diagonally at π/4.
- `walls` tells how they lie on upright faces, whichever way those face: `'level'`, by default, or `'upright'`.
- `length: [Infinity, Infinity]` runs them unbroken, like a wall’s lining from floor to ceiling.
- `bevel` is how wide their eased edges are, 0.003 by default, and `seam` is half the width of the dark joint between them, 0.0016 by default.
- `seed` lays them differently, for surfaces that share a layout, a whole number, 0 by default.
