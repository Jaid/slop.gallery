import type {Node} from 'three/webgpu'

import {atan, float, max} from 'three/tsl'

import {corridorPortals} from '#src/lib/gallery/corridorHall.ts'

import {inside, line, visibleDetail} from '../filters.ts'

/** A surveyor’s rose: four long points, four shorter diagonal ones and a graduated ring. Coordinates are normalized to the outer ring. */
export function surveyInlay(p: Node<'vec2'>) {
  const r = p.length().toVar()
  const ax = p.x.abs()
  const ay = p.y.abs()
  const short = ax.add(ay).div(0.7).add(ax.sub(ay).abs().div(0.17))
  const long = ax.max(ay).div(0.77).add(ax.min(ay).div(0.13))
  const rose = inside(long.min(short).sub(1))
  const angle = atan(p.y, p.x)
  const divisions = angle.mul(32 / (2 * Math.PI)).fract().sub(0.5).abs()
  const ticks = inside(divisions.sub(0.095)).mul(inside(float(0.85).sub(r))).mul(inside(r.sub(0.96))).mul(visibleDetail(max(p.x.fwidth(), p.y.fwidth()), 0.15))
  const rings = line(r.sub(0.98), 0.011).max(line(r.sub(0.826), 0.008))
  return rose.max(ticks).max(rings)
}

/** Distance along the hall from the nearest bay joint, for lining detail and contact darkening. */
export const corridorJointDistance = (z: Node<'float'>) => corridorPortals.reduce<Node<'float'>>((nearest, {center}) => nearest.min(z.sub(center).abs()), float(60))
