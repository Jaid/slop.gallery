import type {Rail} from './Rail.ts'

import {CubicBezierCurve3, Vector3} from 'three/webgpu'

import {hallwayCarpetColor, withHallwayCarpet} from '#src/lib/gallery/hallwayCarpet.ts'
import PolylineTubeGeometry from '#src/lib/gallery/railings/PolylineTubeGeometry.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import flower from './flower.ts'
import {mirrored, turn} from './Rail.ts'

/** how far the grip’s middle stands off the paper, how far from either end of the rail its flowers sit and from where on the grip runs straight */
const [reach, inset, shoulder] = [92, 145, 282]
const [hue] = hallwayCarpetColor
/** glossy enamel in the hue of the carpet below, whatever it is dyed in, worn a little darker */
const enamel = {
  title: 'Peacock enamel',
  color: withHallwayCarpet([hue, 96, 38], environmentSeed),
  roughness: 0.26,
  metalness: 0,
  reflections: 0.72,
  lacquer: {
    amount: 0.4,
    roughness: 0.17,
  },
  wear: {
    amount: 0.5,
    color: withHallwayCarpet([hue, 88, 24], environmentSeed),
    scale: 18,
    roughness: 0.09,
  },
}

/** The Hallway’s and the solar hall’s handrails: a grip of enamel in the hue of the carpet on forked stems of brass, whose leaves cradle it, with a smiling daisy at either end. */
export default function daisyChain(rail: Rail) {
  const {length} = rail
  const green = metal(enamel)
  const gold = metal(metalFinishes.inlayBrass)
  rail.add(green, turn(24, [[shoulder, 27], [length - shoulder, 27]]).scale(1, 1.16, 1).rotateY(Math.PI / 2).translate(0, 0, reach))
  // A line of gold runs along its underside, like the vein of a leaf.
  rail.add(gold, turn(10, [[shoulder, 4], [length - shoulder, 4]]).rotateY(Math.PI / 2).translate(0, -29, reach))
  rail.solid(30, [shoulder, 0, reach], [length - shoulder, 0, reach])
  for (const sign of [1, -1]) {
    const x = sign === 1 ? inset : length - inset
    bloom(rail, x)
    const join = x + sign * (shoulder - inset)
    const elbow = new CubicBezierCurve3(
      new Vector3(x, 0, 48),
      new Vector3(x + sign * 85, 0, 48),
      new Vector3(join - sign * 65, 0, reach),
      new Vector3(join, 0, reach),
    )
    rail.add(green, new PolylineTubeGeometry(elbow.getPoints(6), 18, 12))
    rail.add(gold, turn(18, [[-32, 11], [-28, 21], [-12, 29], [-4, 33], [6, 33], [11, 30], [11, 23]]).scale(1, 1.13, 1).rotateY(sign * Math.PI / 2).translate(join, 0, reach))
    rail.solid(26, [join, 0, reach], [x, 0, 56], [x, 0, 16])
    rail.solid(28, [x, -42, 97], [x, 42, 97])
    rail.solid(28, [x - 42, 0, 97], [x + 42, 0, 97])
  }
  for (const x of rail.supports) {
    sprig(rail, x)
  }
}
/** A daisy on the brass stem that holds the end of the grip to the wall. It looks up a little and stands upright, however steep the flight is. */
function bloom(rail: Rail, x: number) {
  const gold = metal(metalFinishes.inlayBrass)
  rail.add(gold, turn(18, [[-2, 47], [5, 47], [9, 43], [9, 33], [17, 26], [27, 24], [74, 20], [87, 16], [87, 0]]).translate(x, 0, 0))
  const upright = -Math.atan(rail.flight.grade)
  for (const [finish, part] of flower()) {
    const [left, right] = [part.clone(), mirrored(part, 'x')].map(face => face.rotateZ(upright).rotateX(-0.34).translate(x, 0, 97))
    rail.add(metal(finish), left, right)
  }
}
/** A fork that grows out of a flared foot, two folded leaves rising from it to cradle the grip. */
function sprig(rail: Rail, x: number) {
  const green = metal(enamel)
  const gold = metal(metalFinishes.inlayBrass)
  rail.add(gold, turn(16, [[-2, 38], [6, 38], [10, 34], [11, 22]]).translate(x, -129, 0))
  rail.add(green, turn(16, [[8, 29], [14, 29], [24, 21], [24, 0]]).translate(x, -129, 0))
  for (const sign of [-1, 1]) {
    const stem = new CubicBezierCurve3(
      new Vector3(x + sign * 9, -129, 16),
      new Vector3(x + sign * 9, -129, reach),
      new Vector3(x + sign * 60, -79, reach),
      new Vector3(x + sign * 100, -58, reach),
    )
    rail.add(gold, new PolylineTubeGeometry(stem.getPoints(10), 8, 9))
    const leaf = turn(10, [[0, 0], [24, 15], [58, 21], [89, 16], [120, 0]])
    rail.add(green, leaf.scale(0.63, 1, 1).rotateY(sign * Math.PI / 2).rotateZ(sign * 0.44).translate(x + sign * 58, -79, reach))
  }
}
