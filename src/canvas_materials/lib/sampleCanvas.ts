import type {CanvasSurface} from './canvasSurface.ts'
import type {Node} from 'three/webgpu'

import {texture, uv, vec2} from 'three/tsl'

/** Sample the image with a filter at least `span` meters wide. Use the plane’s continuous UV derivatives, even when `at` snaps to a stitch center. */
export default function sampleCanvas({map, uvPerMeter}: CanvasSurface, at: Node<'vec2'>, span: number) {
  const area = uvPerMeter.mul(span).max(uv().fwidth())
  return texture(map, at.clamp()).grad(vec2(area.x, 0), vec2(0, area.y)).rgb
}
