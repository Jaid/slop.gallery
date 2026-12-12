import type {Recipe} from './recipe.ts'

import cast from './cast.ts'

/** Listen before awaiting the simplifier’s WebAssembly, so even the first message reaches us. A single deal per worker. */
globalThis.addEventListener('message', ({data}: MessageEvent<ReadonlyArray<Recipe>>) => {
  Promise.all(data.map(cast)).then(forms => {
    globalThis.postMessage(forms, {transfer: forms.flatMap(({indices, positions, normals}) => [indices.buffer, positions.buffer, normals.buffer])})
  }).catch((error: unknown) => globalThis.reportError(error))
})
