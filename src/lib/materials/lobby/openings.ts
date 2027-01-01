import type {WallOpening} from '#src/lib/placement/wallGeometry.ts'
import type {RoomWall} from '#src/rooms/base/Room.ts'
import type {Node} from 'three/webgpu'

import {positionLocal, select, uniform, vec2} from 'three/tsl'
import {Vector4} from 'three/webgpu'

import {openingArc} from '#src/lib/placement/wallGeometry.ts'
import walls from '#src/rooms/lobby/walls.ts'

type Float = Node<'float'>

/** how far everything is from an opening where there is none, in meters */
const nowhere = 100
/** far below any wall, for doors, which have no sill */
const floorless = -50
/** what an opening is: none at all, a rectangle, an arch or two arches, mirrored about the middle of their wall */
const [none, rectangle, arch, twoArches] = [0, 1, 2, 3]
/** the middle of the wall’s opening along it, half its width and, for an arch, its center’s height and its radius, or else its top and its bottom */
const measures = new Map<string, Vector4>
const kinds = new Map<string, number>
for (const [id, wall] of Object.entries<RoomWall>(walls)) {
  const holes: Array<WallOpening> = Object.values(wall.holes ?? {})
  if (!holes.length) {
    continue
  }
  const [hole] = holes
  const isArch = hole.profile === 'arch'
  const isPair = holes.length === 2 && isArch && holes[0].u === -holes[1].u
  if (holes.length > 1 && !isPair) {
    throw new Error(`The Lobby’s ${id} wall has openings its finishes can’t follow.`)
  }
  const {center, radius} = openingArc(hole)
  const size = isArch ? [center, radius] : [hole.height, hole.bottom ?? floorless]
  for (const part of ['wall', 'trim', 'cornice']) {
    const mesh = `${part}-lobby-${id}`
    measures.set(mesh, new Vector4(isPair ? Math.abs(hole.u) : hole.u, hole.width / 2, ...size))
    kinds.set(mesh, isPair ? twoArches : (isArch ? arch : rectangle))
  }
}
const nothing = new Vector4

/** How far a point of a wall or its trim lies outside the wall’s doorway or window, and which way over the wall that grows. Far away on anything that has none, like the vault’s lunette or the trim the Lobby lends to other rooms. */
export default function openingDistance() {
  const size = uniform(new Vector4).onObjectUpdate(({object}) => measures.get(object!.name) ?? nothing)
  const kind = uniform(none).onObjectUpdate(({object}) => kinds.get(object!.name) ?? none)
  const mirror = select(kind.greaterThan(arch + 0.5).and(positionLocal.x.lessThan(0)), -1, 1)
  const x = positionLocal.x.mul(mirror).sub(size.x).toVar()
  const y = positionLocal.y
  const across = x.abs().sub(size.y)
  const isArch = kind.greaterThan(rectangle + 0.5)
  // A flat arch has its center below the height it springs from, up to which its jambs stand straight.
  const spring = size.z.add(size.w.mul(size.w).sub(size.y.mul(size.y)).max(0).sqrt())
  const crown = vec2(x, y.sub(size.z))
  const isCurved = isArch.and(y.greaterThan(spring))
  const over = y.sub(size.z)
  const under = size.w.sub(y)
  const upright = over.max(under)
  const square = across.max(upright)
  const distance: Float = select(kind.lessThan(none + 0.5), nowhere, select(isCurved, crown.length().sub(size.w), select(isArch, across, square)))
  const sideways = vec2(x.sign(), 0)
  const level = vec2(0, select(over.greaterThan(under), 1, -1))
  const outward: Node<'vec2'> = select(isCurved, crown.div(crown.length().max(0.001)), select(isArch.or(across.greaterThan(upright)), sideways, level))
  return {
    distance: distance.toVar(),
    /** how far the point lies above the center of its arch, or above the top of a square opening */
    over,
    isArch,
    /** whether the opening is an arch and the point lies above the height it springs from */
    isCurved,
    /** how far the point lies from the middle of the opening */
    x,
    outward: outward.mul(vec2(mirror, 1)).toVar(),
  }
}
