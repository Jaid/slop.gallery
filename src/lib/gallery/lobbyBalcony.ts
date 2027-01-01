import type {FloorPolygon} from './floorPolygons.ts'
import type {Vec3} from './types.ts'

import {vec2} from 'math'

import {antechamberRiser, upperStoryRiserCount} from './antechamber.ts'
import {wallFace, wallTop} from './architectureDimensions.ts'
import GalleryDeck from './GalleryDeck.ts'
import lobby from './lobby.ts'
import {shoulder} from './lobbyVault.ts'

type Point = readonly [x: number, z: number]

const half = lobby.width / 2
/** how far the deck reaches into the Lobby from the center lines of its walls */
const overhang = 2
/** how far the upper story pushes out past the long walls of the ground floor, over the rooms beside them */
const outset = 1
/** the legs of the clipped corners where the side walks turn into the south walk */
const chamfer = 1.2
const innerX = half - overhang
const innerZ = lobby.southZ - overhang
const outerX = half + outset
const {northZ, southZ} = lobby
/** the deck’s inner edge as an open line from the north end of the east walk round to that of the west walk, with the deck on its right */
const edge = [[innerX, northZ], [innerX, innerZ - chamfer], [innerX - chamfer, innerZ], [-innerX + chamfer, innerZ], [-innerX, innerZ - chamfer], [-innerX, northZ]] as const satisfies ReadonlyArray<Point>

/**
 * The picture gallery round three sides of the Lobby, in museum meters: a walk 3 m wide down either long side, joined along the south wall over the Antechamber doorway with clipped corners, and open to the north wall, where both walks end under the rose. Two meters of it overhang the ground floor; the third pushes its picture walls out over the rooms beside the Lobby.
 */
export const lobbyBalcony = {
  floorY: upperStoryRiserCount * antechamberRiser,
  soffitY: wallTop,
  skirting: 0.18,
  /** the guard along the inner edge: how far in from it its rails run and how high its handrail stands */
  guard: {
    inset: 0.12,
    height: 1.04,
  },
  overhang,
  chamfer,
  /** the inner edges of the side walks and of the south walk */
  innerX,
  innerZ,
  /** the center line of the upper picture walls, and of the Hallway’s outer walls behind them */
  outerX,
  /** the inner face of the upper picture walls */
  upperFace: outerX - wallFace,
  edge,
  /** the open well the deck surrounds: its inner edge, closed along the north wall’s center line */
  well: edge satisfies FloorPolygon,
  /** the whole deck, out to the center lines of the walls round it */
  outline: [[-outerX, northZ], [-innerX, northZ], [-innerX, innerZ - chamfer], [-innerX + chamfer, innerZ], [innerX - chamfer, innerZ], [innerX, innerZ - chamfer], [innerX, northZ], [outerX, northZ], [outerX, southZ], [-outerX, southZ]] as const satisfies ReadonlyArray<Point>,
  /** the deck in convex pieces: both side walks, both clipped corners with the end of the south walk, and its middle */
  pieces: [
    ...[-1, 1].flatMap((side): Array<FloorPolygon> => {
      const at = (x: number, z: number): Point => [side * x, z]
      return [
        [at(innerX, northZ), at(outerX, northZ), at(outerX, innerZ - chamfer), at(innerX, innerZ - chamfer)],
        [at(innerX, innerZ - chamfer), at(outerX, innerZ - chamfer), at(outerX, southZ), at(innerX - chamfer, southZ), at(innerX - chamfer, innerZ)],
      ]
    }),
    [[-innerX + chamfer, innerZ], [innerX - chamfer, innerZ], [innerX - chamfer, southZ], [-innerX + chamfer, southZ]],
  ] as ReadonlyArray<FloorPolygon>,
} as const

/**
 * The deck’s inner edge offset by `distance` meters into the deck, or out over the well for a negative one, with mitered corners. Its ends stay square to the north wall.
 */
export function balconyEdge(distance: number): Array<Point> {
  // the right-hand normals of the edge’s segments, which point into the deck
  const normals = edge.slice(1).map(([x, z], index): Point => {
    const [px, pz] = edge[index]
    const length = Math.hypot(x - px, z - pz)
    return [(z - pz) / length, -(x - px) / length]
  })
  return edge.map(([x, z], index) => {
    const a = normals[Math.max(0, index - 1)]
    const b = normals[Math.min(normals.length - 1, index)]
    const scale = distance / (1 + vec2.dot(a, b))
    return [x + (a[0] + b[0]) * scale, z + (a[1] + b[1]) * scale]
  })
}

/** The guard’s line in plan: the deck’s edge moved in to its rails, both ends dying into the north wall’s face. */
export const balconyGuardLine = () => balconyEdge(lobbyBalcony.guard.inset).map(([x, z], index, points): Point => [x, index === 0 || index === points.length - 1 ? northZ + wallFace : z])

const deck = new GalleryDeck({
  bounds: {
    min: [-outerX, northZ],
    max: [outerX, southZ],
  },
  floorY: lobbyBalcony.floorY,
  soffitY: lobbyBalcony.soffitY,
  well: lobbyBalcony.well,
  guard: {
    height: lobbyBalcony.guard.height,
    line: balconyGuardLine(),
  },
})

/** Whether the point lies on the deck in plan, its inner edge counting as part of the well. */
export const onLobbyBalcony = (x: number, z: number) => deck.covers(x, z)

/** There is no ceiling slab under the cantilever. Even just below its exposed soffit, visitors and loose works are on the ground story, or in the rooms beside it. */
export const lobbyBalconyFloor = (x: number, y: number, z: number) => deck.floorAt(x, y, z)

/** Whether the position is on the deck, from a meter under it up to just over the shoulders of the vault, which roof the walks. */
export function insideLobbyBalcony([x, y, z]: Vec3) {
  return y >= lobbyBalcony.floorY - 1 && y <= shoulder.y + 0.2 && onLobbyBalcony(x, z)
}

/** How far along the ray, in multiples of its direction, it first meets the deck’s slab from any side or its guard, or undefined if it never does. Aim from the ground floor never gets past them to the picture walls above. */
export const lobbyBalconyRayDistance = (origin: Vec3, direction: Vec3) => deck.rayDistance(origin, direction)

