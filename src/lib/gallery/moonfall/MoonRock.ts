import type {PickupShape} from '../pickups/Pickup.ts'
import type {RockGrain} from './MoonRockGeometry.ts'
import type RockForm from './RockForm.ts'

import MoonRockMaterial from '../../materials/MoonRockMaterial.ts'
import ovalFoot from '../pickups/ovalFoot.ts'
import Pickup, {PickupModel} from '../pickups/Pickup.ts'
import moonRockGeometry from './MoonRockGeometry.ts'

/** how heavy a moon rock is for its size, in kilograms per cubic meter: a porous breccia of welded regolith, lighter than solid basalt */
const density = 2200
/** how much of its body’s least thickness is rounded off at every edge */
const rounding = 0.3
/** how high the patches it lies on are, and how far over the ground they keep the rest of its body, in meters */
const footHeight = 0.008
const footLift = 0.005
/** the one stone all moon rocks are of, which lives as long as the page, so every rock shares its compiled pipeline */
let stone: MoonRockMaterial | undefined
/**
 * A moon rock: a loose piece of the breccia strewn over Moonfall’s crater, small enough to pick up and throw, unlike the ejecta blocks fixed to the crater’s ground. There are a few of them, each of a form of its own, which the environment seed rolls and lays out, see `src/rooms/moonfall/rocks.ts`.
 * It weighs what its form and its stone make it, so a small one flies far and a large one barely leaves the hand. Its body is the box round its form, its edges rounded off, on three patches under it that bear it: lying on the box’s broad face, it would creep across the triangles of the crater’s ground and never come to rest.
 */
export default class MoonRock extends Pickup {
  readonly id: string
  readonly mass: number
  readonly reach: number
  readonly shapes: ReadonlyArray<PickupShape>
  readonly title = 'Moon Rock'

  /** `number` tells it from the other rocks, counted from 1, `form` is its form and `grain` tells where in the stone it lies. */
  constructor(number: number, readonly form: RockForm, private readonly grain: RockGrain) {
    super()
    const {size, volume} = form
    this.id = `moon-rock-${number}`
    // to the next 10 g
    this.mass = Math.round(volume * density * 100) / 100
    this.reach = Math.round((0.14 + Math.max(...size)) * 100) / 100
    const [width, height, depth] = size
    this.shapes = [...ovalFoot(width / 2, depth / 2, footHeight), {
      border: Math.min(width, height - footLift, depth) * rounding,
      kind: 'box',
      position: [0, (height + footLift) / 2, 0],
      size: [width, height - footLift, depth],
    }]
  }

  createModel(detail = 1) {
    stone ??= new MoonRockMaterial
    return new MoonRockModel([{
      name: 'moon-rock',
      geometry: moonRockGeometry(this.form, this.grain, detail),
      material: stone,
    }])
  }
}

/** A moon rock’s mesh, which owns its geometry, but not the stone all of them share. */
class MoonRockModel extends PickupModel {
  override dispose() {
    for (const {geometry} of this.parts) {
      geometry.dispose()
    }
  }
}
