import type {Node} from 'three/webgpu'

import {float, Fn, hash, If, mix, mx_noise_float, mx_noise_vec3, normalWorldGeometry, positionWorld, vec3} from 'three/tsl'

import {heightNormal, visibleDetail} from '../filters.ts'
import {wallPlane} from '../walls/wallPlane.ts'

export type StonePart = 'slabs' | 'trim'
type Float = Node<'float'>
type PlanePoint = Node<'vec2'>

type Bond = (wall: PlanePoint) => {
  /** address in the quarry, shared by a pair of matched leaves */
  block: PlanePoint
  /** offset from the bottom left of the slab, in meters */
  local: PlanePoint
  /** where this face cuts the block, for bookmatching */
  section?: Node<'vec3'>
  size: PlanePoint
}

/** Cross section of the joint, in meters. */
type Joint = {
  /** width of each eased edge */
  bevel: number
  /** how far the filler sits below the face */
  depth: number
  /** clear distance between the slabs */
  gap: number
  /** typical width lost to wear, in meters */
  wear?: number
}

/** Once the fade is *over* the sample can’t contribute, not even to the derivatives of the stone’s height. Branch before the eight lattice lookups, keeping the pixel derivatives outside the branch. */
export const fineNoise = (point: Node<'vec3'>, fade: Float) => Fn(() => {
  const sample = vec3(0).toVar()
  If(fade.greaterThan(0), () => {
    sample.assign(mx_noise_vec3(point).mul(fade))
  })
  return sample
})()

/** The bond divides the wall into slabs. Each gets a stable offset into a solid block, a few independent random numbers and a filtered joint. Trim takes a continuous cut instead, including around corners and across the soffits of arches. */
export function ashlar(part: StonePart, bond: Bond, {bevel, depth, gap, wear = 0}: Joint) {
  // Before any shift or reflection at a joint. The three noise channels share a lattice lookup per octave; fade each octave as soon as the pixel is too wide to resolve it.
  const width = positionWorld.fwidth()
  const pixel = width.x.max(width.y).max(width.z).toVar()
  const detail = (size: number) => visibleDetail(pixel, size)
  const stone = (point: Node<'vec3'>) => ({
    point,
    pixel,
    detail,
    // Even across the room, the broad folds are usually still visible. Only branch for the fine grain.
    noise: (frequency: number) => (frequency < 19 ? mx_noise_vec3(point.mul(frequency)).mul(detail(1 / frequency)) : fineNoise(point.mul(frequency), detail(1 / frequency))),
  })
  if (part === 'trim') {
    return {
      ...stone(positionWorld),
      pick: () => float(0.5),
      edge: float(1),
      seam: float(0),
      shoulder: float(0),
      normal: heightNormal,
    }
  }
  const plane = wallPlane()
  const {block, local, size, section = positionWorld} = bond(plane.p)
  // Don’t sample the same block again on the opposite wall. Keep hash inputs small positive integers, exact even as floats.
  const side = normalWorldGeometry.x.add(normalWorldGeometry.z.mul(2)).round()
  const id = side.mul(100_000).add(block.x.mul(509)).add(block.y).add(500_001)
  const pick = (stream: number) => hash(id.add(stream * 1_048_573))
  const point = section.add(vec3(pick(0), pick(1), pick(2)).mul(101)).toVar()
  const distances = local.min(size.sub(local))
  const edge = distances.x.min(distances.y)
  // Abrasion varies along each arris, not across the whole slab. Keep the two sides independent so the occasional nick takes a little out of just one edge.
  const nick = wear ? mx_noise_float(point.mul(58)).mul(detail(0.017)).add(mx_noise_float(point.mul(240)).mul(detail(0.004))).smoothstep(0, 0.77) : float(0)
  const half = nick.mul(wear).add(gap / 2)
  // Integrate both sides of each line against a soft pixel filter, separately along each axis so a grazing view of one edge doesn’t blur the other.
  const span = plane.p.fwidth().max(0.00001)
  const extent = span.mul(1.13)
  const strip = (radius: Float) => {
    const near = distances.sub(radius).smoothstep(extent.negate(), extent)
    const far = distances.add(radius).smoothstep(extent.negate(), extent)
    const cover = far.sub(near)
    return cover.x.max(cover.y)
  }
  const seam = strip(half)
  // Cavity shading dies away on the shoulder. When the slope itself becomes subpixel, distribute its mean shade over the remaining coverage instead.
  const outer = half.add(bevel)
  const face = edge.smoothstep(half, outer)
  const shoulder = strip(outer).sub(seam).mul(mix(float(0.5), face.oneMinus(), detail(bevel * 2)))
  // Average the slope across the pixel. A derivative of the wrapped height would miss the bevel or flash as the joint crosses a 2×2 pixel quad.
  const profile = (d: PlanePoint) => d.abs().smoothstep(half, outer).mul(depth)
  const step = span.mul(0.74).max(bevel * 0.12)
  const rise = profile(distances.add(step)).sub(profile(distances.sub(step)))
  const resolved = span.smoothstep(bevel * 0.5, bevel * 3).oneMinus()
  const slope = size.mul(0.5).sub(local).sign().mul(rise).div(step.mul(2)).mul(resolved)
  return {
    ...stone(point),
    pick,
    edge,
    seam,
    shoulder,
    normal: (height: Float) => plane.normal(slope, height.mul(face)),
  }
}
