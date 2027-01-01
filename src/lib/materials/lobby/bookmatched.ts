import type {StonePart} from './ashlar.ts'
import type {Cut} from './cipollino.ts'
import type {Node} from 'three/webgpu'

import {float, positionWorld, vec2, vec3} from 'three/tsl'

import {lintel, sill} from './order.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>

/** how wide and how high a slab of the Lobby’s cipollino is, in meters */
const size = [1.6, lintel - sill] as const

/** The Lobby’s slabs in pairs cut from one piece and opened like a book. The trim is cut from the block in one piece. */
export default function bookmatched(part: StonePart) {
  let leaf: Float = float(1)
  return {
    bond: (plane: Point) => {
      const slab = vec2(...size)
      const grid = plane.sub(vec2(0, sill)).div(slab)
      const pair = grid.x.mul(0.5).add(0.5)
      leaf = pair.fract().sub(0.5)
      return {
        block: vec2(pair.floor(), grid.y.floor()),
        local: grid.fract().mul(slab),
        size: slab,
        // The saw kerf and the final polishing take a few millimeters off each face, so the finest veins don’t quite coincide.
        section: vec3(leaf.abs().mul(2 * size[0]), plane.y, leaf.sign().mul(0.006)),
      }
    },
    /** How the slab under `wall` cuts through the block. Every pair lies at a pitch of its own. Call it after the slabs are laid. */
    cut: ({pick, point, wall}: {
      pick: (stream: number) => Float
      point: Node<'vec3'>
      wall: Point
    }): Cut & {
      /** Turns meters along and up the wall into meters in the block. */
      inBlock: (v: Point) => Node<'vec3'>
    } => {
      const side = leaf.sign()
      const inBlock = (v: Point) => vec3(v.x.mul(side), v.y, 0)
      const isTrim = part === 'trim'
      return {
        point,
        dx: (isTrim ? positionWorld.dFdx() : inBlock(wall.dFdx())).toVar(),
        dy: (isTrim ? positionWorld.dFdy() : inBlock(wall.dFdy())).toVar(),
        rake: pick(6).mul(0.716).add(0.44).mul(pick(3).sub(0.34).sign()),
        inBlock,
      }
    },
  }
}
