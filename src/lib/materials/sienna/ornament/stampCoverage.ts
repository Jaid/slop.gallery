import type {Node} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

type Float = Node<'float'>

/** how many pixels wide an edge is drawn: wider without the temporal antialiasing of the heavy mode, where thin lines would break into dashes */
const softness = graphicsProfile.postprocessing ? 1 : 1.5

/**
 * How much of a pixel a shape covers, from a channel of a die that holds its distances, clipped `reach` meters from the edge either way.
 *
 * Closer than that reach, the distance is sharpened to an edge about one pixel wide. From farther away, the clipped distances the mip chain averaged are as good as the coverage itself, so one channel serves every distance and nothing has to be faded out.
 */
export default function stampCoverage(channel: Float, reach: number, pixel: Float) {
  return channel.sub(128 / 255).mul(pixel.reciprocal().mul(2 * reach / softness).max(1)).add(0.5).clamp(0, 1)
}
