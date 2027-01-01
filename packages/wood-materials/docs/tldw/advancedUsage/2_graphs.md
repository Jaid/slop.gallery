# graphs of your own

`createWoodGraph(grain, mask, {marks, normal})` builds the wood’s nodes from any grain, like attributes of your own. The optional `mask` tells what the geometry knows about a point: how deep in a hollow it lies (`hollow`), how much light reaches it (`shade`), how much rougher it is (`roughness`) and relief like carving (`relief`). The third argument takes `marks` and the view-space `normal` that relief tilts. Build the graph once and hand it to every material that shares it. A material takes either a `graph` or `marks`, as a graph already holds its marks.

```typescript
import {attribute} from 'three/tsl'
import WoodMaterial, {attributeGrain, createWoodGraph} from 'wood-materials'

const carved = createWoodGraph(attributeGrain(), {
  hollow: attribute<'float'>('cavity', 'float'),
})
const frame = new WoodMaterial({
  ...finish,
  grime: 0.5,
}, {graph: carved})
```

The nodes in `material.graph`, like `color`, `roughness`, `rings`, `pores`, `knot` and the `joint` of boards and parquet, are there to build on too. Assign the same node objects to every instance of a subclass.
