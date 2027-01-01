import type {FloorPolygon} from './floorPolygons.ts'
import type {Vec3} from './types.ts'

import {insetPolygon} from '../geometry.ts'
import balconyRayDistance from './balconyRayDistance.ts'
import {insidePolygon, rectanglePolygon} from './floorPolygons.ts'
import {floorRectangle, onFloorRectangle} from './floors.ts'
import {lobbyBalcony} from './lobbyBalcony.ts'
import salon from './salon.ts'

// The west wall steps in a meter over the glass downstairs, to the back of the Lobby’s picture wall. Center the lantern and the open well on the narrower room.
const west = lobbyBalcony.outerX
const east = salon.center[0] + salon.size[0] / 2
const north = salon.center[1] - salon.size[1] / 2
const south = salon.center[1] + salon.size[1] / 2
const plan = floorRectangle(west, north, east, south)
const width = 2.5
const chamfer = 1.4
const left = west + width
const right = east - width
const start = north + width
const end = south - width
const well = [
  [left + chamfer, start],
  [right - chamfer, start],
  [right, start + chamfer],
  [right, end - chamfer],
  [right - chamfer, end],
  [left + chamfer, end],
  [left, end - chamfer],
  [left, start + chamfer],
] as const satisfies FloorPolygon
const guard = {
  height: 1.06,
  inset: 0.12,
}
const posts = insetPolygon(well, -guard.inset)

/** The four walks and their clipped corners, in world meters. The guard follows the whole octagon, including the side in front of the arch. */
export const salonMezzanine = {
  ...plan,
  bounds: rectanglePolygon(plan),
  offsetX: plan.center[0] - salon.center[0],
  floorY: lobbyBalcony.floorY,
  soffitY: lobbyBalcony.soffitY,
  /** Stucco under both decks over the Salon, with another 8 cm below it for moldings and rosettes. */
  plasterY: lobbyBalcony.soffitY - 0.04,
  get clearanceY() {
    return this.plasterY - 0.08
  },
  width,
  chamfer,
  well,
  guard,
  rail: [...posts, posts[0]],
  // Convex pieces for the floor colliders. Each clipped corner is a triangle between two straight runs.
  pieces: [
    rectanglePolygon(floorRectangle(west, north, east, start)),
    rectanglePolygon(floorRectangle(west, end, east, south)),
    rectanglePolygon(floorRectangle(west, start, left, end)),
    rectanglePolygon(floorRectangle(right, start, east, end)),
    [well[7], [left, start], well[0]],
    [well[1], [right, start], well[2]],
    [well[3], [right, end], well[4]],
    [well[5], [left, end], well[6]],
  ] satisfies Array<FloorPolygon>,
} as const

export function salonMezzanineFloor(x: number, y: number, z: number) {
  return y >= salonMezzanine.soffitY && onFloorRectangle(plan, x, z) && !insidePolygon(well, x, z) ? salonMezzanine.floorY : undefined
}

export const salonMezzanineRayDistance = (origin: Vec3, direction: Vec3) => balconyRayDistance(salonMezzanine, origin, direction)
