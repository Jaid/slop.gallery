import type {GhostReading} from './ghostMap.worker.ts'
import type {TextureNode, UniformNode} from 'three/webgpu'

import {texture, uniform} from 'three/tsl'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, UnsignedByteType} from 'three/webgpu'

import {trackLoadingPromise} from '#src/lib/loadingItems.ts'

import {readingOf} from './ghostMapWorker.ts'

/** the ghosts a haunted material reveals, see {@link ghostTexture} */
export type GhostTexture = {
  /** Frees the textures, the material they go with being disposed. */
  dispose: () => void
  /** the ghost map’s levels in red, 0 to 1: nothing at first, the ghosts once it is read */
  node: TextureNode
  /** 1 once the ghosts are in, 0 until then and for good without them, so whatever comes with them, like the color correction a haunted work takes on, comes along */
  present: UniformNode<'float', number>
  /** resolves once the ghost map is read, with whether it shows ghosts: not without a ghost map, nor where it can’t be read */
  ready: Promise<boolean>
}

let lastTexture = 0
/**
 * The ghosts of the work whose image came with `ghostMap`, if any, for a haunted material to reveal.
 * A worker reads the ghost map, once for every material showing the work (`readingOf`), while the texture shows no ghost, a single dark texel, and a loading item meanwhile; then the ghosts are swapped in, so the material keeps the pipeline it compiled, which it shares with every work without a ghost map. Each material has textures of its own.
 */
export default function ghostTexture(ghostMap?: Blob): GhostTexture {
  const owned = [levelsTexture({
    levels: Uint8Array.of(0),
    width: 1,
    height: 1,
  }, 'ghosts-none')]
  const node = texture(owned[0])
  const present = uniform(0)
  let disposed = false
  const reveal = async (drawn: Blob) => {
    const reading = await readingOf(drawn)
    if (disposed) {
      return false
    }
    const ghosts = levelsTexture(reading, 'ghosts')
    owned.push(ghosts)
    node.value = ghosts
    present.value = 1
    return true
  }
  // A loading item until then, which captures and the frozen world’s frames wait for.
  const ready = ghostMap ? trackLoadingPromise(`ghost-map:${++lastTexture}`, reveal(ghostMap).catch((error: unknown) => {
    console.warn('The ghost map could not be read; the work shows no ghosts.', error)
    return false
  })) : Promise.resolve(false)
  return {
    node,
    present,
    ready,
    dispose() {
      disposed = true
      for (const uploaded of owned) {
        uploaded.dispose()
      }
    },
  }
}

/** The levels of a ghost map as a texture of one channel, red, with mipmaps, its rows running bottom up as a texture’s v does. */
function levelsTexture({height, levels, width}: GhostReading, name: string) {
  if (levels.length !== width * height) {
    throw new RangeError(`A ${width} × ${height} ghost map has ${width * height} levels, not ${levels.length}.`)
  }
  const ghosts = new DataTexture(levels, width, height, RedFormat, UnsignedByteType)
  ghosts.name = name
  ghosts.colorSpace = NoColorSpace
  ghosts.generateMipmaps = true
  ghosts.magFilter = LinearFilter
  ghosts.minFilter = LinearMipmapLinearFilter
  ghosts.anisotropy = 16
  ghosts.needsUpdate = true
  return ghosts
}
