# grain

The second argument tells where the fibers run:

- `grain: 'x' | 'y' | 'z'` runs them along an axis of the mesh. The rings lie round a pith some way off the piece, as in a log, so they arc through it and run on round its edges.
- `grain: 'level'` runs them along whichever of x and z lies in the face, for pieces built along either.
- `grain: 'attribute'`, the default, reads them from the geometry, which lets the parts of one mesh each have a grain of their own, like the legs and the top of a table.
- `boards` and `parquet` lay whole surfaces, see below.

For `'attribute'`, the geometry holds a vec3 `woodGrain` per vertex: the meters along the fibers, the meters across them and a whole number that tells its piece from the others.

```typescript
import {BoxGeometry, Float32BufferAttribute} from 'three/webgpu'

const leg = new BoxGeometry(0.06, 0.7, 0.06)
const {array, count} = leg.getAttribute('position')
const grain = Array.from({length: count}, (_, i) => {
  const [x, y, z] = array.subarray(i * 3)
  // Slanted across the leg, so its four sides show different rings.
  return [y, x * 0.83 + z * 0.57, 1]
})
leg.setAttribute('woodGrain', new Float32BufferAttribute(grain.flat(), 3))
```
