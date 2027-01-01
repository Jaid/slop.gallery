# loading

Woods look their rings, fibers and figure up in three small textures, which a worker makes in about a third of a second as soon as the first wood is created. Until then they wear plain colors.

`loadWood()` starts that earlier and resolves once the textures are there, like for a loading screen or before taking a picture:

```typescript
import {loadWood} from 'wood-materials'

await loadWood()
```

Nothing is downloaded. Where no worker starts, the page makes them itself.
