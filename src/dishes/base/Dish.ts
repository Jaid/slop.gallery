import Pickup from '#src/lib/gallery/pickups/Pickup.ts'

/** One independently grabbable piece, centered over the plate’s well with its foot at local y = 0. Syrup or honey it stands in belongs to it. */
export default abstract class Dish extends Pickup {
  /** The smallest, normal and largest scale a deal may serve it at, 1 being as large as it is modeled. Even the largest has to stay within the rim of every plate. */
  abstract readonly scales: readonly [smallest: number, normal: number, largest: number]
}
