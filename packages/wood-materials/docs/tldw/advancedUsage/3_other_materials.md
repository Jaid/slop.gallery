# other materials

A material of any class can run the wood’s graphs, like a floor that mirrors its room. It only has to hold the uniforms as `wood`:

```typescript
import type {ParquetLayout, WoodFinish} from 'wood-materials'

import {woodGraph, WoodUniforms} from 'wood-materials'

class MirroringParquet extends MirrorMaterial {
  readonly wood = new WoodUniforms

  constructor(layout: ParquetLayout, finish: WoodFinish) {
    super()
    const graph = woodGraph('parquet')
    this.wood.setParquet(layout)
    this.wood.setFinish(finish)
    this.colorNode = graph.color
    this.roughnessNode = graph.roughness
    this.normalNode = graph.normal
  }
}
```
