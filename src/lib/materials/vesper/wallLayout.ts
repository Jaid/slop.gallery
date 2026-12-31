import type {WallOpening} from '#src/lib/placement/wallGeometry.ts'
import type {Node} from 'three/webgpu'

import {float, positionLocal, select, uniform, vec2} from 'three/tsl'
import {Vector4} from 'three/webgpu'

import {wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import {openingArc} from '#src/lib/placement/wallGeometry.ts'
import walls from '#src/rooms/vesper/walls.ts'

import {insideBy} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'

type Float = Node<'float'>

/** the name of the mesh of the Vesper’s gilt beads, which take the material of its walls */
export const beadingName = 'vesper-beading'
/** the arch both doorways share, and the radius out to its casing’s far edge */
const arc = openingArc(walls.south.holes!.sienna)
const reveal = arc.radius + wallOpeningTrim
/** half the width of each face, the middle of its doorway, how far the field left of that reaches, and whether it is a wall at all */
const faces = new Map<string, Vector4>(Object.entries(walls).map(([name, {holes, width}]) => {
  const half = width / 2 - wallFace
  // A wall without a doorway has it well beyond the corner.
  const door = holes ? Object.values<WallOpening>(holes)[0].u : 50
  return [`wall-vesper-${name}`, new Vector4(half, door, Math.min(half, door - reveal), 1)]
}))
faces.set(beadingName, new Vector4(12, 50, 12, 0))

/** Where a point lies on the walls of the Vesper. Every face hands in its own measures by the name of its mesh, so all of them share one material, the beads too. */
export default function wallLayout() {
  const face = uniform(faces.get('wall-vesper-north')!).onObjectUpdate(({object}) => faces.get(object!.name)!)
  const p = positionLocal.xy.toVar()
  const end = face.x.sub(p.x.abs())
  const jamb = vec2(p.x.sub(face.y), p.y.sub(arc.center).max(0))
  const arch = jamb.length().sub(reveal)
  const side = end.min(arch)
  const pixel = p.fwidth().max(0.00001)
  return {
    p,
    /** the footprint of a pixel */
    span: pixel.x.max(pixel.y),
    /** how far the point lies from the nearest corner or casing */
    side,
    /** whether this is the beading instead of a wall */
    beading: float(1).sub(face.w),
    /** The panel from `bottom` to `top`, `margin` off every corner and casing: how far inside it a point lies, which way its nearest edge faces, how much of the pixel it covers and lines that run along its edges. */
    panel: (bottom: number, top: number, margin: number) => {
      const vertical = p.y.sub(bottom).min(float(top).sub(p.y))
      const near = side.sub(margin)
      const across = select(end.lessThan(arch), vec2(p.x.sign().negate(), 0), jamb.div(jamb.length().max(0.001)))
      const inward = select(near.lessThan(vertical), across, vec2(0, float((top + bottom) / 2).sub(p.y).sign()))
      const distance = near.min(vertical)
      const width = inward.abs().dot(pixel)
      return {
        inward,
        distance,
        width,
        cover: insideBy(distance.negate(), width),
        rule: (offset: number, radius: number) => bandBy(distance.add(offset), radius, width),
      }
    },
    /** How far a point lies from the middle of its board in a row of boards about `width` wide, scaled to that width. Whole ones fill the wall on each side of the doorway. */
    boards: (width: number): Float => {
      const left = p.x.lessThan(face.y)
      const start = select(left, face.x.negate(), face.y.add(reveal))
      const length = select(left, face.z, face.x).sub(start)
      const board = length.div(length.div(width).round().max(1))
      return p.x.sub(start).div(board).fract().sub(0.5).mul(width)
    },
  }
}
