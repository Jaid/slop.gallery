import type {PickupPart} from '#src/lib/gallery/pickups/Pickup.ts'

import Pickup, {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'

/** A serving and, optionally, the syrup or honey left on its china when lifted. Each owns its mesh resources. */
export class DishModel extends PickupModel {
  constructor(parts: ReadonlyArray<PickupPart>, readonly onPlate?: PickupModel) {
    super(parts)
  }

  override dispose() {
    super.dispose()
    this.onPlate?.dispose()
  }
}

/** One independently grabbable piece, centered over the plate’s well with its foot at local y = 0. */
export default abstract class Dish extends Pickup {
  /** The smallest, normal and largest scale a deal may serve it at, 1 being as large as it is modeled. Even the largest has to stay within the rim of every plate. */
  abstract readonly scales: readonly [smallest: number, normal: number, largest: number]

  abstract override createModel(detail: number): DishModel
}
