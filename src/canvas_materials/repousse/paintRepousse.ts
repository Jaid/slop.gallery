import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, luminance, mix, mx_cell_noise_vec3, mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import imagePatch from '../lib/imagePatch.ts'

/** the hammer pitch and the span over which the embossed image changes height, in meters at scale 1 */
export const hammerPitch = 0.0105
export const chaseSpan = 0.005
/** depth at the center of a hammer mark, in hammer pitches */
const depth = 0.032
/** The material’s settings, also accepted as live uniforms by the painter. */
export type RepousseKnobs = {
  hammer: Amount
  patina: Amount
  scale: Amount
}

export default function paintRepousse(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, {hammer, patina, scale}: RepousseKnobs) {
  const {fine, position, uvPerMeter} = surface
  const span = float(chaseSpan).mul(scale)
  const sample = imagePatch(surface, span)
  const height = (at: Node<'vec2'>) => luminance(sample(at)).sqrt().smoothstep(0.08, 0.85)
  const dx = vec2(uvPerMeter.x.mul(span), 0)
  const dy = vec2(0, uvPerMeter.y.mul(span))
  // The brightest point is raised 9 mm. Differentiate along the sheet, not the screen axes, so the relief stays put when the work turns.
  const raised = vec2(height(uv().add(dx)).sub(height(uv().sub(dx))), height(uv().add(dy)).sub(height(uv().sub(dy)))).mul(0.009 / (2 * chaseSpan))
  const marks = hammerMarks(position)
  const detail = fine(hammerPitch)
  const tone = surface.luminance.clamp().sqrt()
  const outline = raised.length().smoothstep(0.12, 0.56)
  // The raised parts and chased contours have been smoothed with a burnisher, so the hammer marks don’t cut across the drawn form.
  const burnished = tone.max(outline)
  material.normalNode = slopeNormal(raised.add(marks.xy.mul(hammer).mul(detail).mul(burnished.mul(-0.7).add(1))))
  const tarnish = mx_noise_float(position.mul(32)).mul(fine(1 / 32)).mul(0.1)
  const hollow = mix(float(0.4), marks.z, detail).mul(hammer).clamp()
  const oxide = tone.sub(tarnish).sub(hollow.mul(0.1)).sub(outline.mul(0.18)).smoothstep(0.08, 0.53).oneMinus().mul(patina)
  const copper = vec3(0.94, 0.395, 0.215).mul(tone.pow(1.35).mul(0.96).add(0.055))
  const verdigris = vec3(0.026, 0.22, 0.17).mul(tone.mul(1.4).add(tarnish).add(0.18))
  material.colorNode = mix(copper, verdigris, oxide)
  material.metalnessNode = mix(float(0.82), float(0.08), oxide)
  material.roughnessNode = mix(hollow.mul(0.075).add(0.42), float(0.83), oxide)
}

/** The deepest hammer impression at a point: the slope of its dished surface in xy and the depth as a share of its maximum in z. */
function hammerMarks(position: Node<'vec2'>) {
  // Stagger the strokes in wandering rows, like successive passes of a small planishing hammer. Carry the shear back into their slopes below.
  const p = position.div(hammerPitch)
  const turn = p.y.mul(0.63)
  const lattice = vec2(p.x.add(turn.sin().mul(0.72)), p.y)
  const cell = lattice.floor()
  const local = lattice.fract()
  let deepest: Node<'vec3'> = vec3(0)
  // A mark is at most 0.68 cells wide in radius and at most 0.29 cells off its lattice point. Only these four can reach into the square.
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const corner = vec2(x, y)
    const shape = mx_cell_noise_vec3(vec3(cell.add(corner), 0))
    const offset = local.sub(corner).sub(shape.xy.sub(0.5).mul(0.58))
    const radius = shape.z.mul(0.26).add(0.42)
    const scaled = offset.div(radius.mul(radius))
    const dish = offset.dot(scaled).oneMinus()
    deepest = dish.greaterThan(deepest.z).select(vec3(scaled.mul(2 * depth), dish), deepest).toVar()
  }
  return vec3(deepest.x, deepest.y.add(deepest.x.mul(turn.cos()).mul(0.63 * 0.72)), deepest.z)
}
