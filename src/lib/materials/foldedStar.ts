import type {Node} from 'three/webgpu'

import {atan, float, rotate, vec2} from 'three/tsl'

/** The angle of a radial ornament, clockwise from its upright axis. At the pole there is no bearing; use zero rather than passing (0, 0) to atan2. */
export function bearing(across: Node<'float'>, upright: Node<'float'>) {
  const pole = across.equal(0).and(upright.equal(0))
  return atan(across, pole.select(1, upright))
}
/** A star cut from a disc of radius one, creased from its center to every tip and valley. The outline is a signed distance to the nearest sector’s edge, positive inside. */
export default function foldedStar(point: Node<'vec2'>, tips: number, waist: number) {
  const half = Math.PI / tips
  const angle = bearing(point.x, point.y)
  const sector = angle.div(2 * half).add(0.5).fract().sub(0.5).mul(2 * half)
  const r = point.length()
  const x = r.mul(sector.sin())
  const y = r.mul(sector.cos())
  const nx = 1 - waist * Math.cos(half)
  const ny = waist * Math.sin(half)
  return {
    edge: float(1).sub(y).mul(ny).sub(x.abs().mul(nx)).div(Math.hypot(nx, ny)),
    // The tilt of each triangular face, in the plane of the disc.
    facet: rotate(vec2(sector.sign().mul(nx), ny), sector.sub(angle)),
  }
}
