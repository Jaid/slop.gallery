import type {Vec3} from './types.ts'

import {lobbyBalconyRayDistance} from './lobbyBalcony.ts'
import {salonDeck} from './salonMezzanine.ts'

/** How far along the ray, in multiples of its direction, it first meets a deck of the upper floor, its slab or its guard, or undefined if it never does: the Lobby’s balcony or the Salon’s mezzanine. */
export default function deckRayDistance(origin: Vec3, direction: Vec3) {
  const distances = [lobbyBalconyRayDistance(origin, direction), salonDeck.rayDistance(origin, direction)].filter(distance => distance !== undefined)
  return distances.length ? Math.min(...distances) : undefined
}
