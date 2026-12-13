import type {WireframeMask} from '../WireframeModule.ts'
import type {TextureNode} from 'three/webgpu'

import {texture} from 'three/tsl'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, UnsignedByteType} from 'three/webgpu'

/** a texture node of a wireframe that may still be drawing */
export type WireframeNode = {
  /** Frees its textures. */
  dispose: () => void
  /** the wireframe in its red channel, 0 to 1 */
  node: TextureNode
  /** resolves once the wireframe shows, or with false if the node was disposed first; rejects if it failed to draw */
  ready: Promise<boolean>
}

/** The mask as a texture of one channel, red, with mipmaps, its rows copied to run bottom up as a texture’s v does. */
export function maskTexture({data, height, width}: WireframeMask, name = 'wireframe') {
  if (data.length !== width * height) {
    throw new RangeError(`A ${width} × ${height} mask has ${width * height} bytes, not ${data.length}.`)
  }
  const flipped = new Uint8Array(data.length)
  for (let y = 0; y < height; y++) {
    flipped.set(data.subarray(y * width, (y + 1) * width), (height - 1 - y) * width)
  }
  const mask = new DataTexture(flipped, width, height, RedFormat, UnsignedByteType)
  mask.name = name
  mask.colorSpace = NoColorSpace
  mask.generateMipmaps = true
  mask.magFilter = LinearFilter
  mask.minFilter = LinearMipmapLinearFilter
  mask.anisotropy = 16
  mask.needsUpdate = true
  return mask
}

/**
 * A texture node of the wireframe `mask` resolves with: nothing lit at first, a texture of a single dark texel, then the wireframe, swapped in, so that a material using the node keeps the pipeline it compiled.
 */
export function wireframeNode(mask: PromiseLike<WireframeMask> | WireframeMask, name = 'wireframe'): WireframeNode {
  const owned = [maskTexture({
    data: Uint8Array.of(0),
    width: 1,
    height: 1,
  }, `${name}-pending`)]
  const node = texture(owned[0])
  let disposed = false
  const ready = Promise.resolve(mask).then(drawn => {
    if (disposed) {
      return false
    }
    const shown = maskTexture(drawn, name)
    owned.push(shown)
    node.value = shown
    return true
  })
  return {
    node,
    ready,
    dispose() {
      disposed = true
      for (const owner of owned) {
        owner.dispose()
      }
    },
  }
}
