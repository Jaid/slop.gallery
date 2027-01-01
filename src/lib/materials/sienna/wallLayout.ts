import type {Node, Object3D} from 'three/webgpu'

import {atan, float, positionLocal, select, uniform, vec2} from 'three/tsl'
import {Vector4} from 'three/webgpu'

import {corniceBands, wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import {openingArc} from '#src/lib/placement/wallGeometry.ts'
import walls from '#src/rooms/sienna/walls.ts'

import {railTop} from './field.ts'

type Float = Node<'float'>
type Face = {
  /** the middle of its arch, how high the arch’s center lies and the radius out to the casing’s far edge */
  arch: Vector4
  /** half the width of its face and the underside of its cornice */
  size: Vector4
}

/** what each wall hands in, by the name of its mesh */
const faces = new Map<string, Face>(Object.entries(walls).map(([name, {height, holes, width}]) => {
  const [lower] = corniceBands
  const opening = holes ? Object.values(holes)[0] : undefined
  const arc = opening && openingArc(opening)
  return [`wall-sienna-${name}`, {
    size: new Vector4(width / 2 - wallFace, height - lower.drop - lower.height / 2),
    // A wall without an arch has it well beyond the corner.
    arch: arc ? new Vector4(opening.u, arc.center, arc.radius + wallOpeningTrim) : new Vector4(50, 0, 0),
  }]
}))
/** a whole wall, for anything else the material is put on */
const plain: Face = {
  size: new Vector4(1e3, 1e3),
  arch: new Vector4(1e4, 0, 0),
}
const faceOf = (object: Object3D | null) => faces.get(object?.name ?? '') ?? plain

/**
 * Where a point lies on the Sienna’s walls, in meters right from the middle of a wall and up from the floor, with everything that borders its paper: the corners, the chair rail, the cornice and the casing of its arch. Each wall hands in its own measures, so all of them share one material.
 *
 * The pixel’s footprint is taken here, before any pattern folds or repeats the plane.
 */
export default function wallLayout() {
  const size = uniform(new Vector4).onObjectUpdate(({object}) => faceOf(object).size)
  const arch = uniform(new Vector4).onObjectUpdate(({object}) => faceOf(object).arch)
  const p = positionLocal.xy.toVar()
  const span = p.fwidth().max(0.00001).toVar()
  const jamb = vec2(p.x.sub(arch.x), p.y.sub(arch.y).max(0)).toVar()
  const casing = jamb.length().sub(arch.z)
  const corner = size.x.sub(p.x.abs())
  const side = corner.min(casing).toVar()
  const foot = p.y.sub(railTop)
  const head = size.y.sub(p.y)
  return {
    p,
    /** the footprint of a pixel along x and y, and the larger of the two */
    span,
    pixel: span.x.max(span.y).toVar(),
    /** how far inside the nearest corner or casing the point lies */
    side,
    /** how far over the chair rail and how far under the cornice it lies */
    foot,
    head,
    /** how far inside the whole field of paper it lies, which way over the wall that distance grows and how far along its border the point is */
    edge: () => {
      const vertical = foot.min(head)
      const distance = side.min(vertical).toVar()
      const level = select(foot.lessThan(head), float(1), float(-1))
      const across = select(corner.lessThan(casing), vec2(p.x.sign().negate(), 0), jamb.div(jamb.length().max(0.001)))
      const inward: Node<'vec2'> = select(side.lessThan(vertical), across, vec2(0, level))
      const round = corner.greaterThan(casing).and(jamb.y.greaterThan(0))
      const upright = select(round, arch.y.add(atan(jamb.x.abs(), jamb.y).oneMinus().add(Math.PI / 2 - 1).mul(arch.z)), p.y)
      return {
        distance,
        inward: inward.toVar(),
        along: select(side.lessThan(vertical), upright, p.x).toVar(),
        /** a pixel’s footprint across the edge */
        width: inward.abs().dot(span).max(0.00001).toVar() as Float,
      }
    },
  }
}
