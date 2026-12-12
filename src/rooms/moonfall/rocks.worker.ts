import type {BlobRockOptions} from 'blob-rock'

export type RockRequest = {
  budget: number
  recipes: ReadonlyArray<BlobRockOptions>
}

/** Install the listener before importing blob-rock, whose module waits for the simplifier’s WebAssembly. */
globalThis.addEventListener('message', ({data: {budget, recipes}}: MessageEvent<RockRequest>) => {
  import('./cast.ts').then(({default: cast}) => {
    const forms = recipes.map(recipe => cast(recipe, budget))
    globalThis.postMessage(forms, {transfer: forms.flatMap(({indices, positions, normals}) => [indices.buffer, positions.buffer, normals.buffer])})
  }).catch((error: unknown) => globalThis.reportError(error))
})
