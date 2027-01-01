# marks

`marks` leaves what a tool or the years did to the wood, on any grain, boards or parquet:

- `adzeMarks({depth, length, width})`: the scoops of hewn timber
- `sawMarks({depth, radius, spacing})`: the arcs of a circular saw on rough-sawn boards
- `dryingChecks({chance, width})`: cracks along the fibers
- `scuffs({wear})`: the scuffs, polish and dirt of a floor that was walked on for years
- `layerMarks(...marks)`: several of them at once

```typescript
import WoodMaterial, {adzeMarks, dryingChecks, layerMarks, timbers} from 'wood-materials'

const hewn = layerMarks(adzeMarks(), dryingChecks({chance: 0.45}))
const finish = {
  timber: timbers.elm,
  roughness: 0.6,
}
const beam = new WoodMaterial(finish, {
  grain: 'x',
  marks: hewn,
})
const post = new WoodMaterial(finish, {
  grain: 'y',
  marks: hewn,
})
```

Marks compile into a shader of their own, which every material with the same marks shares. Make them once, like `hewn`, and hand them to all of those materials: calling `adzeMarks()` again makes new marks and another shader. Wood without marks never pays for them.

`scuffs` takes its `wear` as a number or as a node, so a floor can be worn along the path everyone takes:

```typescript
import {positionWorld} from 'three/tsl'

const path = scuffs({wear: positionWorld.z.abs().smoothstep(0.3, 1.5).oneMinus()})
```

Marks of your own are a function from a point of the `WoodFace` to its `relief` in meters, its `shade` and, if it changes that, its `roughness`, all as TSL nodes. `place` tells where the point lies on the whole floor, for marks that run on over the joints.
