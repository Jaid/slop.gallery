import type {FloorRectangle} from './floors.ts'
import type {PendantMount} from './pendants/CeilingProbe.ts'
import type {Vec3} from './types.ts'

import {wallFace} from './architectureDimensions.ts'
import corridor, {corridorHallFloor, corridorHallSpan, corridorPassage} from './corridor.ts'
import {insidePolygon} from './floorPolygons.ts'
import {lodgeWindow, lodgeWindowCutout} from './lodge.ts'

/** a length along the hall and its extent along it, from its north end to its south end, in world z */
type Stretch = readonly [north: number, south: number]

const hall = corridorPassage.spans[corridorHallSpan]
const [centerX] = hall.start
const {floorY} = corridor
/** half the hall’s width between the center lines of its walls */
const halfWidth = corridorPassage.width / 2
/** how far the walls’ faces stand off the hall’s middle */
const faceX = halfWidth - wallFace
/** where the hall’s frame begins and ends: at the lines across it where its elbows end, which the frames at both ends stand just inside */
const northZ = hall.start[1] + hall.from
const southZ = hall.start[1] + hall.to
/** how deep a frame is along the hall: its posts, its tie beam and its principal rafters */
const frameDepth = 0.26
/** how many bays follow the window’s bay down to the hall’s south end, all as long as the window’s */
const baysAfterWindow = 9
/**
 * Every bay but the first is as long as the one centered on the Lodge’s window; the first, at the north end, takes what is left, a little shorter.
 * From frame to frame along their middles.
 */
const bayLength = (southZ - frameDepth / 2 - lodgeWindow.z) / (baysAfterWindow + 0.5)
/** the middles of the frames along the hall, north to south: one at either end, its face flush with the end of the hall’s frame, and the rest between its bays */
const frameZs = [
  northZ + frameDepth / 2,
  ...Array.from({length: baysAfterWindow + 2}, (_, i) => lodgeWindow.z + (i - 0.5) * bayLength),
]
if (Math.abs(frameZs.at(-1)! - (southZ - frameDepth / 2)) > 1e-9) {
  throw new Error('The Corridor’s frames have to end flush with its hall.')
}
/** the bay the Lodge’s west window opens into, counted from the hall’s north end, which centers on it */
const windowBay = 1
/** the bays between neighboring frames, from the middle of one to the middle of the next */
const bays: ReadonlyArray<Stretch> = frameZs.slice(1).map((south, i) => [frameZs[i], south])
/**
 * The long hall of the Corridor as a timber-framed gallery under its own pitched roof, south of the elbow round the Lodge’s bay to the elbow toward the flight up to the Sienna.
 *
 * Heavy oak frames divide it into eleven bays: a post against either wall standing on a plinth, a tie beam across on top of them with an arched brace springing from each post, but in the frames at either end, which stand open to the elbows, and a king post up to the ridge between two principal rafters. Wall plates run along both walls on the tie beams, purlins and the ridge beam carry the boarded roof between the frames. Between the posts the walls are wainscoted in boards up to a chair rail and plastered above it, and a lantern hangs from the ridge in the middle of every bay. A runner lies down the middle of the oak floor, and a bench stands against either wall in the middle bay.
 *
 * Every height is over the hall’s floor and every x off its middle, positive toward the Lodge in the east; z runs down the hall in world meters.
 */
const corridorHall = {
  centerX,
  floorY,
  halfWidth,
  faceX,
  northZ,
  southZ,
  frameDepth,
  frameZs,
  bays,
  windowBay,
  /** the post against either wall: how far its face stands off the hall’s middle, how deep it sinks into the wall behind its face and how wide it is along the hall */
  post: {
    face: faceX - 0.24,
    back: faceX + 0.03,
    width: frameDepth,
  },
  /** the plinth every post stands on: how far its face stands off the hall’s middle, how high and how wide along the hall it is */
  plinth: {
    face: faceX - 0.29,
    height: 0.22,
    width: frameDepth + 0.08,
  },
  /** the tie beam on top of the posts, across the hall: the height of its underside and its top, and how wide it is along the hall */
  tieBeam: {
    bottom: 3.04,
    top: 3.34,
    width: frameDepth - 0.02,
  },
  /** the wall plate along either wall on the tie beams, which the roof rests on: how far its face stands off the hall’s middle, the height of its underside and its top; it caps the walls, which stop 3.1 m over the floor, out to their backs */
  wallPlate: {
    face: faceX - 0.2,
    back: halfWidth + wallFace,
    bottom: 3.08,
    top: 3.36,
  },
  /** the arched brace from each post up to the tie beam, as thick along the hall as given, along the inside of an ellipse from where it springs off the post to where it meets the tie beam’s underside, `depth` meters across */
  brace: {
    spring: 2.1,
    crown: 0.5,
    depth: 0.17,
    width: 0.16,
  },
  /** the roof: the height of its boarding’s underside at the ridge, how thick the boarding is and how deep the principal rafters and purlins stand under it */
  roof: {
    crown: 4.62,
    thickness: 0.16,
    rafter: 0.19,
  },
  /** the ridge beam under the roof’s crown, along the hall: half its width and how deep it hangs under the crown */
  ridge: {
    half: 0.11,
    depth: 0.26,
  },
  /** the king post from the middle of each tie beam up to the ridge beam: half its width across the hall and along it */
  kingPost: {
    half: 0.095,
    width: 0.2,
  },
  /** the purlin along each roof slope, between the frames: how far its upright inner face stands off the hall’s middle and how deep it hangs under the boarding there */
  purlin: {
    inner: 0.85,
    depth: 0.16,
  },
  /** the skirting along both walls between the hall’s ends: how high it is and how far it stands out of the walls’ faces */
  skirting: {
    height: 0.17,
    proud: 0.022,
  },
  /** the chair rail along both walls, which caps the boarded wainscot under the plaster: the height of its middle, how high it is and how far it stands out */
  chairRail: {
    middle: 0.74,
    height: 0.065,
    proud: 0.045,
  },
  /** the timber casing round the Lodge’s window on the hall’s side: how wide its jambs and head are on the wall, how far they stand out, how far the sill under it reaches into the hall and how far it reaches down past the opening’s foot */
  windowCasing: {
    width: 0.09,
    proud: 0.03,
    sill: 0.075,
    sillHeight: 0.025,
  },
  /** the gable boarding at either end above the elbows’ lower ceilings, 3.4 m over the floor: the height its foot starts at, overlapping the end frame’s tie beam, and how thick it is */
  gable: {
    bottom: 3.28,
    thickness: 0.05,
  },
  /** the runner down the middle of the floor: how wide and thick it is and how far its ends keep from the hall’s */
  runner: {
    width: 1.3,
    thickness: 0.016,
    margin: 0.75,
  },
  /** the bench against either wall in the middle bay: its length, depth from the wall’s face and the height of its seat */
  bench: {
    bay: 5,
    length: 2.3,
    depth: 0.42,
    seat: 0.46,
    plank: 0.06,
    leg: 0.07,
  },
  /** the lantern in the middle of every bay, hung from the ridge beam: the height of its light over the floor */
  lantern: {
    height: 2.9,
  },
  /** how high over the floor the hall’s air reaches, up to its crown */
  height: 4.62,
} as const

/** how steeply the underside of the roof boarding rises from the wall plates’ faces to the crown, in meters per meter across the hall */
export const corridorHallRoofSlope = (corridorHall.roof.crown - corridorHall.wallPlate.top) / corridorHall.wallPlate.face
/** The height of the underside of the hall’s roof boarding over its floor, `x` meters off the hall’s middle, from the wall plates’ faces to the crown. */
export function corridorHallCeiling(x: number) {
  return corridorHall.roof.crown - Math.min(Math.abs(x), corridorHall.wallPlate.face) * corridorHallRoofSlope
}

/** The lantern in the middle of every bay, hung on a rod from the underside of the ridge beam. */
export const corridorHallLanterns: ReadonlyArray<PendantMount> = bays.map(([north, south]) => {
  const z = (north + south) / 2
  const ridgeBottom = floorY + corridorHall.roof.crown - corridorHall.ridge.depth
  const light: Vec3 = [centerX, floorY + corridorHall.lantern.height, z]
  return {
    anchor: [centerX, ridgeBottom, z],
    normal: [0, -1, 0],
    drop: ridgeBottom - light[1],
    light,
  }
})

/** The runner down the middle of the hall’s floor, in world meters, its ends as far from the hall’s as its margin. */
export const corridorHallRunner: FloorRectangle = {
  center: [centerX, (northZ + southZ) / 2],
  size: [corridorHall.runner.width, southZ - northZ - corridorHall.runner.margin * 2],
}

/** Whether the position lies in the air over the hall’s floor up to the crown of its roof, which rises above the passage’s ceiling and so above what the passage itself holds. */
export function insideCorridorHall([x, y, z]: Vec3) {
  return y >= floorY - 1 && y <= floorY + corridorHall.height && insidePolygon(corridorHallFloor, x, z)
}

/** The ids of the hall’s two long walls, on its east side toward the Lodge and its west side: the passage’s walls along its span, which run on round its elbows. */
export const corridorHallWallIds = [corridorPassage.walls[corridorHallSpan].id, corridorPassage.walls[corridorPassage.spans.length + corridorHallSpan].id] as const

/** The Lodge’s west window on the hall’s side, in world meters: the opening through the east wall and its lining, which the casing frames, as its z from north to south and its height from bottom to top. */
export const corridorHallWindow = {
  y: [lodgeWindowCutout.position[1] - lodgeWindowCutout.size[1] / 2, lodgeWindowCutout.position[1] + lodgeWindowCutout.size[1] / 2] as const,
  z: [lodgeWindowCutout.position[2] - lodgeWindowCutout.size[2] / 2, lodgeWindowCutout.position[2] + lodgeWindowCutout.size[2] / 2] as Stretch,
}

export default corridorHall
