import type {WoodField, WoodFields} from './fieldSizes.ts'

import {DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three/webgpu'

import {blanks, fieldSizes} from './fieldSizes.ts'

const textures = new Map<WoodField, DataArrayTexture | DataTexture>
let loading: Promise<void> | undefined

/** The page’s one texture of a field, which every wood shares, so never dispose it. It holds its average all over until the fields are made, see {@link loadWood}. */
export default function fieldTexture(name: WoodField) {
  // Without a page, like in unit tests, nothing ever draws it.
  if ('document' in globalThis || 'WorkerGlobalScope' in globalThis) {
    loadWood().catch((error: unknown) => {
      console.warn('The textures of wood could not be made, so it stays plain.', error)
    })
  }
  return blankTexture(name)
}

/**
 * Makes the textures every wood looks its rings, fibers and figure up in, which takes a worker about a third of a second, and resolves once they are there.
 *
 * The first wood starts it by itself and wears plain colors until then. Call it earlier to have them in time, or await it before a picture is taken.
 */
export function loadWood() {
  loading ??= makeFields().then(fields => {
    for (const name of Object.keys(fieldSizes) as Array<WoodField>) {
      const field = blankTexture(name)
      field.image.data = fields[name]
      field.needsUpdate = true
    }
  })
  return loading
}

function blankTexture(name: WoodField) {
  return textures.getOrInsertComputed(name, () => {
    const [width, height, layers] = fieldSizes[name]
    const data = new Uint8Array(width * height * layers * 4)
    for (let index = 0; index < data.length; index += 4) {
      data.set(blanks[name], index)
    }
    const field = layers > 1 ? new DataArrayTexture(data, width, height, layers) : new DataTexture(data, width, height)
    field.name = `wood ${name}`
    field.wrapS = RepeatWrapping
    field.wrapT = RepeatWrapping
    field.magFilter = LinearFilter
    field.minFilter = LinearMipmapLinearFilter
    field.generateMipmaps = true
    field.anisotropy = 2
    field.needsUpdate = true
    return field
  })
}
/** Has a worker make the fields, or the page itself where none starts, like behind a bundler that leaves workers out. */
async function makeFields() {
  const {promise, reject, resolve} = Promise.withResolvers<WoodFields>()
  let worker: Worker | undefined
  try {
    worker = new Worker(new URL('fields.worker.ts', import.meta.url), {
      type: 'module',
      name: 'wood-fields',
    })
    worker.addEventListener('message', ({data}: MessageEvent<WoodFields>) => resolve(data))
    worker.addEventListener('error', reject)
    return await promise
  } catch {
    const {default: make} = await import('./fields.ts')
    return make()
  } finally {
    worker?.terminate()
  }
}
