import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, mix, mx_cell_noise_vec3, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import imagePatch from '../lib/imagePatch.ts'

/** center-to-center spacing of the crosses at scale 1, in meters */
export const pitch = 0.009
/** semiaxes of a stitch in units of the grid, small enough that even the shoulders stay inside the cell */
const length = 0.65
const width = 0.22
const area = Math.PI * length * width
// The common area of two identical ellipses at right angles: eight elliptical sectors out to their diagonal.
const overlap = 4 * length * width * Math.atan(width / length)
const plyPeriod = pitch / 4

/** The material’s settings, also accepted as live uniforms by the painter. */
export type CrossStitchKnobs = {
  loft: Amount
  scale: Amount
  twist: Amount
}

export default function paintCrossStitch(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, {loft, scale, twist}: CrossStitchKnobs) {
  const {fine, footprint, image, position, uvPerMeter} = surface
  const grid = position.div(pitch)
  const cell = grid.round()
  const local = grid.sub(cell)
  const tension = mx_cell_noise_vec3(vec3(cell, 0))
  const detail = fine(pitch)
  const span = float(pitch).mul(scale)
  const pixel = footprint.div(span)
  const center = uv().sub(local.mul(span).mul(uvPerMeter))
  // Pick one floss color per cross on a perceptual grid. From afar a pixel sees many spools, not one quantized sample.
  const spool = imagePatch(surface, span)(center).sqrt().mul(24).round().div(24).pow2()
  const dye = mix(image, spool, detail)
  const plyDetail = fine(plyPeriod).mul(twist)
  const stitch = (axis: Node<'vec2'>, start: Node<'float'>) => {
    const across = vec2(axis.y.negate(), axis.x)
    const u = local.dot(axis)
    const v = local.dot(across).add(tension.z.sub(0.5).mul(0.024))
    // A paraboloid tapers down to the needle holes. Both the edge coverage and the normal use its analytic gradient, never a derivative across the cell boundary.
    const ellipse = u.div(length).pow2().add(v.div(width).pow2())
    const gradient = axis.mul(u.mul(2 / length ** 2)).add(across.mul(v.mul(2 / width ** 2)))
    const mask = insideBy(ellipse.sub(1), pixel.mul(gradient.length()))
    // Two plies spiral up the strand. Their helical ridge tilts the normal as well as tinting the yarn; each pull of the needle starts on a different part of the twist.
    const phase = u.mul(pitch / plyPeriod).sub(v.mul(2)).add(start).mul(2 * Math.PI)
    const ply = phase.cos().mul(plyDetail)
    const twistSlope = axis.mul(pitch / plyPeriod).sub(across.mul(2)).mul(phase.sin()).mul(2 * Math.PI * 0.21).mul(plyDetail).mul(ellipse.oneMinus().max(0))
    return {
      mask,
      ply,
      slope: gradient.mul(ply.mul(0.21).add(1)).add(twistSlope).mul(-0.09),
    }
  }
  const lower = stitch(vec2(Math.SQRT1_2, -Math.SQRT1_2), tension.x)
  const upper = stitch(vec2(Math.SQRT1_2, Math.SQRT1_2), tension.y)
  const visibleLower = lower.mask.mul(upper.mask.oneMinus())
  const under = mix(float(area - overlap), visibleLower, detail)
  const over = mix(float(area), upper.mask, detail)
  const scrim = vec3(0.089, 0.049, 0.027).mul(under.add(over).oneMinus())
  material.colorNode = scrim.add(dye.mul(under.mul(lower.ply.mul(0.11).add(0.84)).add(over.mul(upper.ply.mul(0.14).add(1.04)))))
  material.normalNode = slopeNormal(lower.slope.mul(visibleLower).add(upper.slope.mul(upper.mask)).mul(detail).mul(loft))
  material.roughness = 0.94
  material.specularIntensity = 0.38
  material.sheenNode = dye.mul(0.26).add(0.06).mul(under.add(over))
  material.sheenRoughness = 0.72
}
