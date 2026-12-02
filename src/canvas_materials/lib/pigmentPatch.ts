import type {CanvasSurface} from './canvasSurface.ts'
import type {Node} from 'three/webgpu'

import {texture, uv, vec2} from 'three/tsl'

/** The picture averaged over at least `span` meters, here or at an offset in meters. Taps share a texture node and the print’s gradients: the derivatives of the lookup itself would pick the wrong mip where a whole brush dab reads a single color. */
export default function pigmentPatch({map, uvPerMeter}: CanvasSurface, span: number) {
  const at = uv()
  const area = at.fwidth().max(uvPerMeter.mul(span))
  const patch = texture(map, at).grad(vec2(area.x, 0), vec2(0, area.y))
  return {
    rgb: patch.rgb,
    offset: (meters: Node<'vec2'>) => patch.sample(at.add(meters.mul(uvPerMeter)).clamp()).rgb,
  }
}
