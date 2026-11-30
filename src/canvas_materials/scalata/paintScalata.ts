import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, luminance, mix, mx_noise_float, texture, uv, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

/** distance between the valleys of the folded sheet at scale 1, in meters */
export const pitch = 0.029

/** The material’s settings, also accepted as live uniforms by the painter. */
export type ScalataKnobs = {
  fold: Amount
  scale: Amount
}

export default function paintScalata(material: MeshPhysicalNodeMaterial, {fine, footprint, map, position, uvPerMeter, view}: CanvasSurface, {fold, scale}: ScalataKnobs) {
  // Project a triangular ridge onto its base plane along the eye ray: its crest at P/2 shifts by −height·vx/vz. Once it covers the next trough, the far face is hidden.
  const share = float(0.5).sub(view.x.div(view.z.max(0.001)).mul(fold)).clamp()
  const turns = position.x.div(pitch)
  const pixel = turns.fwidth()
  const chalkFace = bands(turns, share, pixel)
  const phase = turns.fract()
  const pixels = uv().fwidth()
  const detail = fine(pitch)
  // Each face carries a whole strip of its picture. Squeeze that strip to the projected width of the face and filter it there, rather than merely showing part of a flat image through a slit.
  const face = (start: Node<'float'>, width: Node<'float'>) => {
    const t = phase.sub(start).div(width.max(0.0001)).clamp()
    const shift = t.sub(phase).mul(pitch).mul(detail)
    const at = uv().add(vec2(shift.mul(scale).mul(uvPerMeter.x), 0)).clamp()
    const stretch = mix(float(1), width.max(pixel.clamp(0.0001, 1)).reciprocal(), detail)
    return {
      image: texture(map, at).grad(vec2(pixels.x.mul(stretch), 0), vec2(0, pixels.y)).rgb,
      shift,
      stretch,
      t,
    }
  }
  const left = face(float(0), share)
  const right = face(share, share.oneMinus())
  const darkness = luminance(left.image).clamp().sqrt().oneMinus()
  const chalk = position.add(vec2(left.shift, 0))
  const sway = mx_noise_float(chalk.mul(42)).mul(0.42)
  // The fold compresses the hatching too. Use its continuous footprint, not derivatives across the jump to the next face.
  const tip = footprint.div(scale).mul(left.stretch)
  const hatch = bands(chalk.dot(vec2(0.42, 0.91)).div(0.0026).add(sway), darkness.mul(0.83), tip.div(0.0026))
  const cross = bands(chalk.dot(vec2(-0.62, 0.78)).div(0.0031).sub(sway), darkness.smoothstep(0.37, 0.97).mul(0.8), tip.div(0.0031))
  const chalkDust = vec3(0.145, 0.034, 0.015)
  const rubbed = mix(vec3(0.84, 0.68, 0.48), chalkDust, darkness)
  const study = mix(rubbed, chalkDust.mul(0.6), hatch.oneMinus().mul(cross.oneMinus()).oneMinus().mul(0.62))
  const crest = mix(right.t.oneMinus(), left.t, chalkFace)
  const crease = crest.smoothstep(0, 0.3).oneMinus().mul(fine(0.3 * pitch)).mul(share.mul(share.oneMinus()).mul(4))
  material.colorNode = mix(right.image, study, chalkFace).mul(crease.mul(-0.22).add(1))
  // Soften the change of slope over the last fraction of a face at the scored valley and folded crest. Below a pixel only the apparent face proportions matter.
  const rounding = mix(float(1), crest.min(crest.oneMinus()).smoothstep(0, 0.065), fine(0.065 * pitch))
  material.normalNode = slopeNormal(vec2(chalkFace.mul(2).sub(1).mul(fold).mul(2).mul(rounding), 0))
  material.roughnessNode = mix(float(0.53), float(0.94), chalkFace)
}

/** Box-filter a train of bands of width `share` turns, settling to exactly that coverage once a pixel spans one period. Works across seams and for a face that has disappeared entirely. */
function bands(turns: Node<'float'>, share: Node<'float'>, footprint: Node<'float'>) {
  const pixel = footprint.clamp(0.0001, 1)
  const center = turns.fract()
  const integral = (x: Node<'float'>) => x.floor().mul(share).add(x.fract().min(share))
  return integral(center.add(pixel.mul(0.5))).sub(integral(center.sub(pixel.mul(0.5)))).div(pixel).clamp()
}
