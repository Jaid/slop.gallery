# grain

The second argument tells where the fibers run:

- `grain: 'x' | 'y' | 'z'` runs them along an axis of the mesh. The rings lie round a pith some way off the piece, as in a log, so they arc through it and run on round its edges.
- `grain: 'level'` runs them along whichever of x and z lies in the face, for pieces built along either.
- `grain: 'attribute'`, the default, reads them from the geometry, which lets the parts of one mesh each have a grain of their own, like the legs and the top of a table.
- `boards` and `parquet` lay whole surfaces, see below.

`withWoodGrain` bakes that grain into a geometry. A function tells it for every vertex how many meters it lies along the fibers and how many across them, and a number tells the piece from the others. Bake each piece before you move and merge it:

```typescript
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {BoxGeometry, Mesh} from 'three/webgpu'
import WoodMaterial, {timbers, withWoodGrain} from 'wood-materials'

const seat = withWoodGrain(new BoxGeometry(1.2, 0.05, 0.35), (x, y, z) => [x, z + y * 0.3], 1)
const legs = [-0.5, 0.5].map((offset, index) => {
  // Slanted across the leg, so its four sides show different rings.
  const leg = withWoodGrain(new BoxGeometry(0.06, 0.4, 0.3), (x, y, z) => [y, x * 0.83 + z * 0.57], 2 + index)
  return leg.translate(offset, -0.225, 0)
})
const bench = new Mesh(mergeGeometries([seat, ...legs]), new WoodMaterial({
  timber: timbers.ash,
  roughness: 0.5,
}))
```

It writes them to the vec3 attribute `woodGrain`, in that order, which a geometry of your own can also fill by itself.
