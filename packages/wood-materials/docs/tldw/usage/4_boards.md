# boards

`boards` lays staggered courses by world position, so separate meshes continue each other’s joints and one material can line a whole room.

```typescript
import hsl from 'okhsl'
import WoodMaterial, {timbers} from 'wood-materials'

const floor = new WoodMaterial({
  timber: timbers.oak,
  roughness: 0.6,
}, {
  boards: {
    axis: 'x',
    width: 0.19,
    length: [1.5, 2.8], // the shortest and the longest board
    bevel: 0.003,
    seam: 0.0016, // half as wide as the joint
    seamColor: hsl.integer(54, 40, 7),
    seed: 23,
  },
})
```

- `axis` is the world axis the boards run along on floors, ceilings and slopes, and `angle` turns them from there, like π/4 for boards laid diagonally.
- `walls` tells how they lie on upright faces, whichever way those face: `'level'`, by default, or `'upright'`.
- `length: [Infinity, Infinity]` runs them unbroken, like a wall’s lining from floor to ceiling.
