import type {WallOpening} from '../placement/wallGeometry.ts'
import type {FloorPolygon} from './floorPolygons.ts'

import {insetPolygon} from '../geometry.ts'
import GalleryDeck from './GalleryDeck.ts'
import lobby from './lobby.ts'
import {lobbyBalcony} from './lobbyBalcony.ts'
import {vaultBays} from './lobbyVault.ts'
import salon, {salonCeiling} from './salon.ts'

type Point = readonly [x: number, z: number]

const [centerX, centerZ] = salon.center
const {floorY, guard, outerX} = lobbyBalcony
/** From the Lobby’s picture wall, a meter inside the ground floor’s west wall, to as far in from its east wall, so the upper story stays centered over the room. */
const width = 2 * (centerX - outerX)
const [, depth] = salon.size
/** half the well’s extent, from the room’s middle: wider than the sculpture’s socket, which stands under its north half, with walks left all round that two visitors can pass on */
const halfX = 2.7
const halfZ = 5
/** the legs of the clipped corners, as long as those of the Lobby’s balcony */
const {chamfer} = lobbyBalcony
/** how high the upper story’s ceiling hangs over its deck */
const clearHeight = 4
/** the bay of the Lobby’s east picture wall the doorway takes the place of, counted from the north, see `vaultBays` */
const bay = 2
const [bayNorth, baySouth] = vaultBays()[bay]
const well: ReadonlyArray<Point> = [[-halfX, -halfZ + chamfer], [-halfX + chamfer, -halfZ], [halfX - chamfer, -halfZ], [halfX, -halfZ + chamfer], [halfX, halfZ - chamfer], [halfX - chamfer, halfZ], [-halfX + chamfer, halfZ], [-halfX, halfZ - chamfer]]

/**
 * The upper story of the Salon: a picture gallery all round an open well over the sculpture and the ottoman, level with the Lobby’s balcony, which a doorway joins it to. The lantern rises from its ceiling.
 * It stands over the ground floor’s room, a meter narrower on either long side. In the west, the Lobby’s balcony takes that meter; in the east, the ground floor’s ceiling runs on outside as a roof.
 * Plan coordinates are in meters relative to the room’s middle, heights are measured from the ground floor.
 */
export const salonMezzanine = {
  floorY,
  /** the underside of the ground floor’s ceiling, which carries the deck */
  soffitY: salonCeiling.underside,
  /** the flat ceiling round the lantern */
  ceilingY: floorY + clearHeight,
  /** The masonry of a wall stands 30 cm higher than its height, which takes it as far into the ceiling’s slab as on the ground floor. */
  wallHeight: clearHeight - 0.19,
  /** between the center lines of its walls */
  size: [width, depth],
  halfX,
  halfZ,
  chamfer,
  well,
  guard,
  /** the stone curb round the well that the guard stands on: how far it reaches into the deck */
  curb: 2 * guard.inset,
} as const satisfies {
  size: Point
} & Record<string, unknown>

/** The doorway between both upper stories, a segmental arch under the fresco’s frieze and the Lobby’s stone band, wide enough to frame the well from the Lobby. */
export const salonMezzanineDoor = {
  bay,
  /** its middle in museum meters */
  z: (lobby.northZ + lobby.southZ + bayNorth + baySouth) / 2,
  opening: {
    width: 2.6,
    height: 2.74,
    rise: 0.86,
    profile: 'arch',
  },
} as const satisfies {
  bay: number
  opening: Omit<WallOpening, 'u'>
  z: number
}

/** The well’s edge, `distance` meters further out into the deck or, for a negative one, in over the well. */
export const salonWellEdge = (distance: number): Array<Point> => insetPolygon(well, -distance)

/** The deck in convex pieces: both long walks, the four clipped corners with the ends of the short walks, and the short walks’ middles. */
export const salonDeckPieces: ReadonlyArray<FloorPolygon> = [-1, 1].flatMap((side): Array<FloorPolygon> => {
  const [outerWallX, outerWallZ] = [width / 2, depth / 2]
  const bevelX = halfX - chamfer
  const bevelZ = halfZ - chamfer
  return [
    [[side * halfX, -bevelZ], [side * outerWallX, -bevelZ], [side * outerWallX, bevelZ], [side * halfX, bevelZ]],
    [[-bevelX, side * halfZ], [bevelX, side * halfZ], [bevelX, side * outerWallZ], [-bevelX, side * outerWallZ]],
    ...[-1, 1].map((end): FloorPolygon => [[side * halfX, end * bevelZ], [side * bevelX, end * halfZ], [side * bevelX, end * outerWallZ], [side * outerWallX, end * outerWallZ], [side * outerWallX, end * bevelZ]]),
  ]
})

const inMuseum = ([x, z]: Point): Point => [x + centerX, z + centerZ]
const guardLine = salonWellEdge(guard.inset)
/** the deck in museum meters, over the ceiling of the whole ground floor */
export const salonDeck = new GalleryDeck({
  bounds: {
    min: inMuseum([-width / 2, -depth / 2]),
    max: inMuseum([width / 2, depth / 2]),
  },
  slab: {
    min: inMuseum([-salon.size[0] / 2, -depth / 2]),
    max: inMuseum([salon.size[0] / 2, depth / 2]),
  },
  floorY,
  soffitY: salonCeiling.underside,
  well: well.map(inMuseum),
  guard: {
    height: guard.height,
    line: [...guardLine, guardLine[0]].map(inMuseum),
  },
})
