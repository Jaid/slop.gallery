import worldClock from '../../worldClock.ts'
import {resultScale} from './climax.ts'

/** when the result of each fusion flipped out of its portal, by the world’s clock, by its work’s id */
const flipped = new Map<string, number>

/** Has the result of a fusion, its work `id`, grow to its size from `at` on by the world’s clock, the moment it flipped out of its portal, as the feel has it: its portrait grows it, on beyond the portal closing. */
export function growResult(id: string, at = worldClock.now()) {
  flipped.set(id, at)
}

/** How big the result of a fusion, its work `id`, is at `now` by the world’s clock, as a share of its size, as the feel has it grow since it flipped out of its portal; nothing for a work that didn’t, or that was let go of since. */
export function resultGrowth(id: string, now = worldClock.now()) {
  const at = flipped.get(id)
  return at === undefined ? undefined : resultScale((now - at) / 1000)
}

/** Lets go of the result of a fusion, its work `id`, which keeps the size it has: as a fusion takes it over, or it leaves the world. */
export function forgetResult(id: string) {
  flipped.delete(id)
}
