import type {Amount, CanvasSurface} from './canvasSurface.ts'
import type {Node} from 'three/webgpu'

import {texture, uv, vec2} from 'three/tsl'

/** Sample the picture over a patch `span` meters across, or over the pixel if larger. Derivatives come from the original UVs, not the sample point, which can jump from stitch to stitch. */
export default function imagePatch({map, uvPerMeter}: CanvasSurface, span: Amount) {
  const area = uvPerMeter.mul(span).max(uv().fwidth())
  return (at: Node<'vec2'>) => texture(map, at.clamp()).grad(vec2(area.x, 0), vec2(0, area.y)).rgb
}
