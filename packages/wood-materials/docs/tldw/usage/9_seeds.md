# seeds

Three whole numbers pick a wood’s figure, its knots, burl and marks and the tone of every piece. They add up and are 0 by default:

- a finish’s `seed`, for one look
- `setEnvironmentSeed(seed)`, for every wood on the page, like the seed a game’s world is built from
- a mesh’s `userData.woodSeed`, for meshes that share a material

```typescript
import {setEnvironmentSeed} from 'wood-materials'

setEnvironmentSeed(worldSeed)
benches.forEach((bench, index) => {
  bench.userData.woodSeed = index
})
```

None of them compiles anything or splits a material. The `seed` of a layout is another matter: it lays the boards and blocks themselves differently.
