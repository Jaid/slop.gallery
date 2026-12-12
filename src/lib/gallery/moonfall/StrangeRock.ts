import type {PickupShape} from '../pickups/Pickup.ts'
import type {Vec3} from '../types.ts'
import type {Mesh} from 'blob-rock'

import Pickup, {PickupModel} from '../pickups/Pickup.ts'
import salonStoneMaterial from '../salonStoneMaterial.ts'
import strangeRockGeometry from './StrangeRockGeometry.ts'

export type RockForm = Mesh & {
  shapes: ReadonlyArray<PickupShape>
  size: Vec3
  volume: number
}

/** how heavy a strange rock is for its size, in kilograms per cubic meter: about what the gallery’s carving stones weigh, from sandstone to marble */
const density = 2500
/**
 * A strange rock: a loose piece of stone strewn over Moonfall’s crater, small enough to pick up and throw, unlike the ejecta blocks fixed to the crater’s ground, and strange there, as it is cut from the stone the seed rolled for the Salon’s sculpture, whose material it shares, see `salonStoneMaterial`. There are a few of them, each of a form of its own, which the environment seed rolls and lays out, see `src/rooms/moonfall/rocks.ts`.
 * It weighs what its form and its stone make it, so a small one flies far and a large one barely leaves the hand. Each surviving blob of the stone gives its body a rounded shape of its own, see `blob-rock`.
 */
export default class StrangeRock extends Pickup {
  readonly id: string
  readonly mass: number
  readonly reach: number
  readonly shapes: ReadonlyArray<PickupShape>
  readonly title = 'Strange Rock'

  /** `number` tells it from the other rocks, counted from 1, and `form` is its form. */
  constructor(number: number, readonly form: RockForm) {
    super()
    const {size, volume} = form
    this.id = `strange-rock-${number}`
    // to the next 10 g
    this.mass = Math.round(volume * density * 100) / 100
    this.reach = Math.round((0.14 + Math.max(...size)) * 100) / 100
    this.shapes = form.shapes
  }

  createModel() {
    return new StrangeRockModel([{
      name: 'strange-rock',
      geometry: strangeRockGeometry(this.form),
      material: salonStoneMaterial(),
    }])
  }
}

/** A strange rock’s mesh, which owns its geometry, but not the stone it shares with the Salon. */
class StrangeRockModel extends PickupModel {
  override dispose() {
    for (const {geometry} of this.parts) {
      geometry.dispose()
    }
  }
}
