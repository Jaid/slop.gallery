import type {Section} from '../lib/sections.ts'
import type {Vector3} from 'three/webgpu'

import {DEGREES_TO_RADIANS as degrees, smoothstep} from 'math'

import Cage from '../lib/Cage.ts'
import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import {floor} from './Lantern.ts'
import {at} from './Tower.ts'

const {cos, sin} = Math
/** where he stands on the gallery, in degrees from the front to the right */
const stand = 54
/** A place on him: to his left, up from the floor and ahead of him. */
const spot = (x: number, y: number, z: number) => at(floor + y, 0.535 + z, stand, x)
/** how far the wind has carried the hem of his oilskin to one side */
const drift = 0.02
/** half as wide as his oilskin at a height, how far it reaches to the front and to the back, and how much the wind has caught it */
const cloth = [
  [0.075, 0.1, 0.082, 0.1, 1],
  [0.15, 0.088, 0.072, 0.086, 0.6],
  [0.235, 0.074, 0.062, 0.068, 0.15],
  [0.3, 0.068, 0.058, 0.06, 0],
  [0.362, 0.074, 0.058, 0.06, 0],
  [0.425, 0.068, 0.05, 0.052, 0],
  [0.448, 0.036, 0.034, 0.036, 0],
  [0.468, 0.034, 0.032, 0.034, 0],
]
type Sleeve = {
  course: ReadonlyArray<Vector3>
  /** the corner of the coat before which it starts */
  from: number
  name: string
  /** where its upper side faces */
  upward: ReadonlyArray<Vector3>
}
/** One holds up the light, the other hand rests on the rail. */
const sleeves: () => ReadonlyArray<Sleeve> = () => [
  {
    name: 'light',
    from: 1,
    course: [[0.062, 0.396, 0], [0.115, 0.392, 0.035], [0.148, 0.452, 0.1], [0.152, 0.515, 0.15]].map(([x, y, z]) => v(x, y, z)),
    upward: [v(0, 1, 0), v(-0.4, 1, 0), v(-0.4, 0.8, -0.8), v(-0.2, 0.5, -1)],
  },
  {
    name: 'rail',
    from: 5,
    course: [[-0.062, 0.396, 0], [-0.112, 0.362, -0.004], [-0.13, 0.3, 0.035], [-0.115, 0.292, 0.092]].map(([x, y, z]) => v(x, y, z)),
    upward: [v(0, 1, 0), v(-0.6, 1, 0), v(-0.4, 1, -0.6), v(0, 1, 0)],
  },
]
const ring = (sides: number, height: number, half: number, front: number, back: number, forth = 0): Section => circle(half ? sides : 1, turn => spot(half * sin(turn), height, forth + (cos(turn) > 0 ? front : back) * cos(turn)))
/** one of his boots from the sole up: half as wide as it is at a height, how far it reaches to the toes and to the heel */
const boot = [
  [-0.004, 0, 0, 0],
  [-0.004, 0.025, 0.068, 0.032],
  [0.012, 0.029, 0.073, 0.035],
  [0.034, 0.027, 0.056, 0.032],
  [0.054, 0.025, 0.028, 0.028],
  [0.115, 0.027, 0.027, 0.027],
  [0.115, 0, 0, 0],
]
/** He stands beneath the middle of his hem, his toes pointing a bit outward. */
const pair = (detail: number) => [-1, 1].map(side => curve(boot, detail).map(([height, half, front, back]) => circle(half ? 8 * detail : 1, turn => {
  const ahead = (cos(turn) > 0 ? front : back) * cos(turn)
  return spot(side * (0.037 + 0.16 * ahead) + half * sin(turn) - drift, height, ahead - 0.01)
})))

/** The keeper. He holds out his own small light to what comes up at him. */
export default class Keeper extends CarvedSegment {
  override apply() {
    this.boots()
    this.coat()
    this.head()
    this.light()
    this.lump([0.152, 0.527, 0.17], [0.02, 0.024, 0.026])
    this.lump([-0.108, 0.287, 0.112], [0.02, 0.016, 0.028])
  }

  boots() {
    const {carving} = this.mesh
    for (const rows of pair(carving.detail)) {
      carving.weave(rows)
    }
    carving.collider(pair(1).flat(2), 0.0006)
  }

  /** His coat with both sleeves in a single skin. */
  coat() {
    const {carving} = this.mesh
    const cage = new Cage
    const rows = cloth.map(([height, half, front, back, wind]) => circle(8, turn => {
      const angle = turn + 22.5 * degrees
      const ahead = cos(angle)
      const flutter = 1 + wind * 0.13 * sin(3 * angle + 0.6)
      return cage.vertex(spot(1.1 * half * sin(angle) * flutter - drift * wind, height + 0.012 * wind * sin(2 * angle), 1.1 * (ahead > 0 ? front : back) * ahead * flutter))
    }))
    cage.face(rows[0].toReversed(), 'coat')
    for (let i = 1; i < rows.length; i++) {
      cage.join(rows[i - 1], rows[i], 'coat', i === 5 ? [1, 5] : [])
    }
    cage.face(rows.at(-1)!, 'coat')
    for (const {course, from, name, upward} of sleeves()) {
      const path = Path.through(course, upward)
      let last = [rows[4][from], rows[4][from + 1], rows[5][from + 1], rows[5][from]]
      for (const [share, thick] of [[0.28, 0.034], [0.5, 0.031], [0.72, 0.028], [0.94, 0.033], [1, 0.03]]) {
        const {normal, point, side} = path.at(share)
        const corners = [225, 135, 45, 315].map(turn => {
          const {x, y, z} = point.clone().addScaledVector(normal, 1.45 * thick * cos(turn * degrees)).addScaledVector(side, 1.45 * thick * sin(turn * degrees))
          return cage.vertex(spot(x, y, z))
        })
        cage.join(last, corners, name)
        last = corners
      }
      cage.face(last, name)
    }
    cage.carve(carving)
  }

  /** A bearded face under a sou’wester, whose brim runs long down his neck. */
  head() {
    const {carving} = this.mesh
    const {detail} = carving
    const skull = [[0.45, 0, 0, 0], [0.458, 0.034, 0.03, 0.032], [0.488, 0.048, 0.042, 0.046], [0.52, 0.05, 0.043, 0.05], [0.556, 0.044, 0.038, 0.045], [0.57, 0, 0, 0]]
    carving.weave(curve(skull, detail).map(([height, half, front, back]) => ring(10 * detail, height, half, front, back)))
    this.lump([0, 0.508, 0.046], [0.0085, 0.013, 0.013])
    for (const side of [-1, 1]) {
      this.lump([0.019 * side, 0.518, 0.036], [0.0065, 0.0055, 0.008], 5, 3)
    }
    const beard = [[0.502, 0, 0, 0.034], [0.498, 0.037, 0.017, 0.03], [0.472, 0.043, 0.024, 0.032], [0.438, 0.033, 0.02, 0.043], [0.404, 0.014, 0.011, 0.052], [0.392, 0, 0, 0.054]]
    carving.weave(curve(beard, detail).map(([height, half, deep, forth]) => circle(half ? 9 * detail : 1, turn => {
      const strand = 1 + 0.07 * sin(4 * turn + height * 90)
      return spot(half * strand * sin(turn), height, forth + deep * strand * cos(turn))
    })))
    const oilskin = [[0.534, 0], [0.532, 0.046], [0.527, 0.084], [0.535, 0.087], [0.551, 0.06], [0.582, 0.053], [0.606, 0.034], [0.613, 0]]
    const hat = (fine: number) => curve(oilskin, fine).map(([height, radius]) => circle(radius ? 12 * fine : 1, turn => {
      const brim = smoothstep(0.056, 0.085, radius)
      const behind = (1 - cos(turn)) / 2
      return spot(0.95 * radius * sin(turn), height + brim * (0.014 - 0.05 * behind ** 1.5), radius * cos(turn) * (1 + brim * (0.42 * behind - 0.1)) - 0.004)
    }))
    carving.weave(hat(detail))
    carving.collider([...hat(1).flat(), ...skull.flatMap(([height, half, front, back]) => ring(8, height, half, front, back)), spot(0, 0.395, 0.055)], 0.0011)
  }

  /** the small light, hung from his fist */
  light() {
    const {carving} = this.mesh
    const [x, y, z] = [0.152, 0.378, 0.178]
    const housing = [[0, 0.03], [0.004, 0.04], [0.014, 0.04], [0.02, 0.031], [0.08, 0.031], [0.084, 0.046], [0.106, 0.02], [0.12, 0.016], [0.126, 0]]
    const body = (detail: number) => [[spot(x, y, z)], ...curve(housing, detail).map(([height, radius]) => circle(radius ? 6 * detail : 1, turn => spot(x + radius * sin(turn), y + height, z + radius * cos(turn))))]
    carving.weave(body(carving.detail), {crease: 38})
    carving.collider(body(1).flat(), 0.0004)
    // The bail stands up into his fist.
    carving.weave(circle(10 * carving.detail, turn => circle(5 * carving.detail, around => {
      const reach = 0.024 + 0.0045 * cos(around)
      return spot(x + reach * sin(turn), y + 0.128 + reach * cos(turn), z + 0.0045 * sin(around))
    })), {periodic: true})
  }

  /** a rounded lump around a place on him */
  lump([x, y, z]: readonly [number, number, number], [wide, high, deep]: readonly [number, number, number], sides = 6, steps = 4) {
    const {carving} = this.mesh
    carving.weave(samples(steps * carving.detail + 1, i => {
      const up = i / steps / carving.detail * 180 * degrees
      return circle(i === 0 || i === steps * carving.detail ? 1 : sides * carving.detail, turn => spot(x + wide * sin(up) * sin(turn), y - high * cos(up), z + deep * sin(up) * cos(turn)))
    }))
  }
}
