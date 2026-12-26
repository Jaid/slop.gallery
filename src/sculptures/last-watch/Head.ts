import type Cage from '../lib/Cage.ts'
import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Bead} from './Arm.ts'

import {DEGREES_TO_RADIANS as degrees} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {circle, curve, middle, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'

const {abs, cos, floor, max, PI, sign, sin} = Math
/** the middle of the head and of the bag behind it, from the mouth to the tip */
const spine = [[0.03, 1.12, 0.62], [0.03, 1.36, 0.74], [0.04, 1.62, 0.76], [0.07, 1.86, 0.66], [0.15, 2.06, 0.55], [0.28, 2.26, 0.49], [0.45, 2.44, 0.42], [0.63, 2.6, 0.3], [0.78, 2.7, 0.12]]
/** share of the spine, half its width, how far it reaches to the front and to the back, and how deep its skin is folded, before the cage is rounded off and only a third of that is left */
const girths = [
  [0.14, 0.42, 0.37, 0.36, 0],
  [0.21, 0.39, 0.33, 0.35, 0],
  [0.29, 0.41, 0.34, 0.34, 0],
  [0.37, 0.37, 0.32, 0.31, 0.04],
  [0.435, 0.345, 0.31, 0.3, 0.15],
  [0.505, 0.5, 0.48, 0.42, 0.22],
  [0.6, 0.655, 0.62, 0.55, 0.2],
  [0.7, 0.7, 0.65, 0.61, 0.1],
  [0.8, 0.62, 0.58, 0.58, 0.03],
  [0.9, 0.42, 0.4, 0.42, 0],
  [0.965, 0.21, 0.19, 0.21, 0],
]
/** the corners of a ring around it, the first in front */
const around = 16
export const makePath = () => Path.through(spine.map(([x, y, z]) => v(x, y, z)), spine.map(() => v(0, 0, 1)))
/** the head and the bag as balls */
export const headBeads = (): Array<Bead> => {
  const path = makePath()
  return samples(41, i => {
    const [width, front, back] = interpolate(girths, i / 40)
    return {
      radius: max(width, front, back),
      spot: path.at(i / 40).point,
    }
  })
}
/** The rings of corners from the crown up to the tip of the bag, which leave room for the eyes. */
const skull = (cage: Cage) => {
  const path = makePath()
  const rings = girths.map(([share, width, front, back, gather]) => {
    const {normal, point, side} = path.at(share)
    return samples(around, i => {
      const turn = i * 2 * PI / around
      const fold = 1 + (i % 2 ? -gather : gather)
      return cage.vertex(point.clone().addScaledVector(side, -width * sin(turn) * fold).addScaledVector(normal, (cos(turn) > 0 ? front : back) * cos(turn) * fold))
    })
  })
  for (let i = 1; i < rings.length; i++) {
    // Two rows of faces make room for the eyes.
    cage.join(rings[i - 1], rings[i], i < 5 ? `head:${floor(i / 2)}` : `bag:${i}`, i === 2 || i === 3 ? [1, 2, 13, 14] : [])
  }
  const last = rings.at(-1)!
  const top = cage.vertex(path.at(1).point)
  for (let i = 0; i < around; i += 2) {
    cage.face([last[i], last[i + 1], last[(i + 2) % around], top], `bag:${rings.length - 1}`)
  }
  return rings
}
/** Loops around an eye, from the head over the brow and the lids into its socket: half as wide, the height above and below its middle, how far it stands out beside, above and below, how pointed its corners are. */
const lids = [
  [0.27, 0.25, 0.2, 0.05, 0.12, 0.04, 1],
  [0.262, 0.21, 0.17, 0.09, 0.25, 0.09, 1.1],
  [0.24, 0.13, 0.12, 0.105, 0.285, 0.125, 1.3],
  [0.212, 0.072, 0.09, 0.095, 0.21, 0.12, 1.6],
  [0.195, 0.056, 0.074, 0.065, 0.155, 0.09, 1.7],
  [0.2, 0.1, 0.1, -0.01, 0.03, 0.02, 1],
]
/** how far each loop is drawn out into a small horn at the outer end of the brow */
const horns = [0.06, 0.17, 0.05, 0, 0, 0]
/** An eyeball: how far out, half its width and height. A raised iris surrounds the pupil, which is a level slot. */
const ball = [[-0.02, 0.2, 0.13], [0.064, 0.182, 0.12], [0.107, 0.142, 0.1], [0.12, 0.112, 0.087], [0.113, 0.106, 0.08], [0.134, 0.09, 0.062], [0.139, 0.076, 0.03], [0.1, 0.07, 0.024], [0.098, 0, 0]]

/** A scowling head on the cage of the kraken. */
export default class Head extends CarvedSegment {
  /** its corners from the crown up to the tip of the bag, of which the arms grow from the first ones */
  readonly rings: ReturnType<typeof skull>

  constructor(mesh: CarvedMesh, private readonly cage: Cage) {
    super(mesh)
    this.rings = skull(cage)
  }

  override apply() {
    for (const side of [-1, 1] as const) {
      this.eye(side)
    }
  }

  /** An eye in the gap the skull has left for it. Its lids belong to the skin. */
  eye(side: -1 | 1) {
    const {cage, mesh: {carving}, rings} = this
    const [low, mid, high] = rings.slice(1, 4)
    const s = side === 1 ? 1 : 13
    const patch = [low[s], low[s + 1], low[s + 2], mid[s + 2], high[s + 2], high[s + 1], high[s], mid[s]]
    const center = middle([cage.at(mid[s]), cage.at(mid[s + 2])])
    const out = v(0.5 * side, 0.02, 0.86).normalize()
    const level = v(0, 1, 0).cross(out).normalize()
    // Their outer corners lie higher, which makes for the scowl.
    const right = level.clone().multiplyScalar(cos(20 * degrees)).addScaledVector(out.clone().cross(level), sin(20 * degrees) * side)
    const upward = out.clone().cross(right)
    const spot = (x: number, y: number, z: number) => center.clone().addScaledVector(right, x).addScaledVector(upward, y).addScaledVector(out, z)
    let last = patch
    for (const [row, [half, above, below, beyond, over, under, pointed]] of lids.entries()) {
      const ring = samples(8, i => {
        const turn = (i - 3) * PI / 4
        const y = sign(sin(turn)) * abs(sin(turn)) ** pointed
        // Toward the nose, the brow hangs lower and farther out.
        const inward = y > 0 ? -side * cos(turn) : 0
        const horn = inward < -0.5 ? horns[row] : 0
        return cage.vertex(spot(half * cos(turn), y * (y > 0 ? above * (1 - 0.55 * inward) : below) + horn, beyond + ((y > 0 ? over * (1 + 0.16 * inward) : under) - beyond) * abs(y)))
      })
      // A single collider would close the eye.
      for (const i of ring.keys()) {
        const j = (i + 1) % ring.length
        cage.face([last[i], last[j], ring[j], ring[i]], `eye${side}/${i}`)
      }
      last = ring
    }
    cage.face(last, 'head:1') // behind the eyeball
    const eyeball = (detail: number) => curve(ball, detail).map(([z, width, height]) => circle(width ? 16 * detail : 1, turn => spot(width * cos(turn), height * sin(turn), z)))
    carving.weave(eyeball(carving.detail), {
      crease: 40,
      lid: true,
    })
    carving.collider(eyeball(1).flat())
  }
}
