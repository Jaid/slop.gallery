import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape, Vector2} from 'three/webgpu'

import {mergeParts} from '../geometry.ts'
import corridorHall, {corridorHallRoofSlope, corridorHallWindow} from './corridorHall.ts'
import {lodgeWindow} from './lodge.ts'
import {withWoodGrain} from './woodGrain.ts'

type Axis = 0 | 1 | 2
/** a box from its smallest corner to its largest, in the hall’s coordinates: x off its middle, y over its floor and z along it in world meters */
type Extent = readonly [min: readonly [number, number, number], max: readonly [number, number, number]]

const {centerX, floorY, northZ, southZ, frameZs, frameDepth, post, plinth, tieBeam, wallPlate, brace, roof, ridge, kingPost, purlin, skirting, chairRail, windowCasing, gable, bench, bays, faceX} = corridorHall
const slope = corridorHallRoofSlope
/** the roof’s pitch, from the level */
const pitch = Math.atan(slope)
/** the height of the outside of the roof over the walls’ backs, where it ends, just over the wall plates’ tops */
const eaveTop = wallPlate.top + 0.06
/** the height of the ridge on the outside of the roof */
const ridgeTop = eaveTop + wallPlate.back * slope
/** How high the underside of the roof boarding lies `x` meters off the hall’s middle, continued past the wall plates’ faces. */
const underside = (x: number) => roof.crown - Math.abs(x) * slope
/** 1 cm into the boarding over `x`, where a timber’s top lies, so it shares no face with the boards’ underside. */
const intoBoarding = (x: number) => underside(x) + 0.01
/** Every piece gets its own figure; the counter keeps them apart. */
let pieces = 0
/**
 * A squared timber, its grain along `grain`, from one corner to the other; the rings run across both its other axes, so neither side face shows them end-on.
 * Built in the hall’s coordinates and moved into the world’s at the end.
 */
function timber([min, max]: Extent, grain: Axis) {
  const size = [0, 1, 2].map(axis => max[axis] - min[axis]) as [number, number, number]
  const piece = new BoxGeometry(...size)
  const [u, v] = ([0, 1, 2] as const).filter(axis => axis !== grain)
  withWoodGrain(piece, (...point) => [point[grain], point[u] * 0.83 + point[v] * 0.57], pieces++)
  return piece.translate(...[0, 1, 2].map(axis => (min[axis] + max[axis]) / 2) as [number, number, number])
}
/** A timber of a constant section in the x–y plane along `outline`, `from` to `to` along the hall, its grain along the outline’s first edge or, with `lengthwise`, along the hall. */
function profiled(outline: ReadonlyArray<readonly [number, number]>, from: number, to: number, lengthwise = false) {
  const piece = new ExtrudeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y))), {
    depth: to - from,
    bevelEnabled: false,
    curveSegments: 1,
  })
  const [[ax, ay], [bx, by]] = outline
  const length = Math.hypot(bx - ax, by - ay)
  const [dx, dy] = [(bx - ax) / length, (by - ay) / length]
  withWoodGrain(piece, (x, y, z) => {
    const first = (x - ax) * dx + (y - ay) * dy
    const second = (y - ay) * dx - (x - ax) * dy
    return lengthwise ? [z, first * 0.83 + second * 0.57] : [first, second + z * 0.4]
  }, pieces++)
  return piece.translate(0, 0, from)
}
/** Mirrors a piece built on the hall’s east side onto its west side. */
const mirrored = (piece: BufferGeometry) => {
  const copy = piece.clone().scale(-1, 1, 1)
  // Mirroring turns every face inside out, so each triangle swaps two of its corners back.
  if (copy.index) {
    const {index} = copy
    for (let i = 0; i < index.count; i += 3) {
      const b = index.getX(i + 1)
      index.setX(i + 1, index.getX(i + 2))
      index.setX(i + 2, b)
    }
    return copy
  }
  for (const attribute of Object.values(copy.attributes)) {
    const {array, itemSize} = attribute
    for (let i = 0; i < attribute.count; i += 3) {
      for (let k = 0; k < itemSize; k++) {
        const b = array[(i + 1) * itemSize + k]
        array[(i + 1) * itemSize + k] = array[(i + 2) * itemSize + k]
        array[(i + 2) * itemSize + k] = b
      }
    }
  }
  return copy
}
/** The piece on both sides of the hall, the given one on its east side. */
const bothSides = (piece: BufferGeometry) => [piece, mirrored(piece)]
/** Moves the hall’s pieces into the world, its floor’s middle at the hall’s middle. */
const placed = (parts: Array<BufferGeometry>) => (parts.length ? mergeParts(parts).translate(centerX, floorY, 0) : undefined)
/** The arched brace on the east side of the frame along the hall at `z`: a band along the inside of a quarter ellipse from the post up to the tie beam, its ends tangent to both and buried in them. */
function archedBrace(z: number) {
  const a = post.face - brace.crown
  const b = tieBeam.bottom - brace.spring
  const steps = 18
  const arc = (grow: number) => Array.from({length: steps + 1}, (_, i) => {
    const angle = i / steps * Math.PI / 2
    return [brace.crown + (a + grow) * Math.cos(angle), brace.spring + (b + grow) * Math.sin(angle)] as const
  })
  const outline = [...arc(0), ...arc(brace.depth).toReversed()]
  const piece = new ExtrudeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y))), {
    depth: brace.width,
    bevelEnabled: false,
    curveSegments: 1,
  })
  // Along the arc, by the angle round its middle, and across it out of the intrados.
  withWoodGrain(piece, (x, y, along) => {
    const angle = Math.atan2((y - brace.spring) / b, (x - brace.crown) / a)
    const out = Math.hypot((x - brace.crown) / a, (y - brace.spring) / b)
    return [angle * (a + b) / 2, (out - 1) * (a + b) / 2 + along * 0.3]
  }, pieces++)
  return piece.translate(0, 0, z - brace.width / 2)
}
/** The principal rafter on the east side of the frame along the hall at `z`, under the roof boarding from the ridge beam down into the wall plate. */
function rafter(z: number) {
  const foot = wallPlate.back - 0.15
  // Its head ends inside the king post.
  const head = kingPost.half - 0.01
  const drop = roof.rafter / Math.cos(pitch)
  const top = intoBoarding
  // A little narrower than the posts and the tie beam, so none of their faces lie in one plane where the foot runs into them.
  const half = frameDepth / 2 - 0.02
  return profiled([[foot, top(foot)], [head, top(head)], [head, top(head) - drop], [foot, top(foot) - drop]], z - half, z + half)
}

/**
 * The long hall’s timber frame and its roof, in world meters, see {@link corridorHall}.
 *
 * `timber` holds every oak piece with its grain baked in for `GrainedWoodMaterial`: the frames’ plinths, posts, tie beams, arched braces, king posts and principal rafters, the wall plates, purlins and ridge beam along the hall, the skirting and chair rails along its walls, the casing round the Lodge’s window and the two benches. `boarding` is the roof between the wall plates and the gables at both ends above the elbows’ lower ceilings; both collide as they are.
 */
export default class CorridorHallGeometry {
  readonly boarding: BufferGeometry
  readonly timber: BufferGeometry

  constructor() {
    pieces = 0
    const east: Array<BufferGeometry> = []
    for (const [i, z] of frameZs.entries()) {
      const [near, far] = [z - frameDepth / 2, z + frameDepth / 2]
      east.push(
        timber([[plinth.face, 0, z - plinth.width / 2], [post.back + 0.01, plinth.height, z + plinth.width / 2]], 0),
        timber([[post.face, plinth.height - 0.02, near], [post.back, tieBeam.bottom + 0.02, far]], 1),
        rafter(z),
      )
      // The end frames frame the faceted arches of the passages beyond the elbows, which their braces would crowd.
      if (i > 0 && i < frameZs.length - 1) {
        east.push(archedBrace(z))
      }
    }
    const timbers: Array<BufferGeometry> = east.flatMap(bothSides)
    for (const z of frameZs) {
      const half = tieBeam.width / 2
      timbers.push(
        timber([[-post.back, tieBeam.bottom, z - half], [post.back, tieBeam.top, z + half]], 0),
        timber([[-kingPost.half, tieBeam.top - 0.02, z - kingPost.width / 2], [kingPost.half, roof.crown - ridge.depth + 0.02, z + kingPost.width / 2]], 1),
      )
    }
    // Along the hall: the wall plates, purlins, skirting and chair rails on both sides, and the ridge beam. The skirting and chair rails end inside the end posts and their plinths, rather than flush with their faces.
    const [railNorth, railSouth] = [northZ + 0.05, southZ - 0.05]
    const along: Array<BufferGeometry> = [
      timber([[wallPlate.face, wallPlate.bottom, northZ], [wallPlate.back, wallPlate.top, southZ]], 2),
      timber([[faceX - skirting.proud, 0, railNorth], [faceX + 0.01, skirting.height, railSouth]], 2),
      timber([[faceX - chairRail.proud, chairRail.middle - chairRail.height / 2, railNorth], [faceX + 0.01, chairRail.middle + chairRail.height / 2, railSouth]], 2),
      (() => {
        // Upright, as deep as given on its inner face toward the ridge and level underneath out to the boarding, which its top runs 1 cm into: none of its faces turns away from the lanterns down the middle of the hall, which would leave it black.
        const {inner} = purlin
        const bottom = underside(inner) - purlin.depth
        const outer = (roof.crown + 0.01 - bottom) / slope
        return profiled([[inner, underside(inner) + 0.01], [outer, bottom], [inner, bottom]], northZ, southZ, true)
      })(),
    ]
    timbers.push(...along.flatMap(bothSides))
    timbers.push(timber([[-ridge.half, roof.crown - ridge.depth, northZ], [ridge.half, roof.crown + 0.08, southZ]], 2))
    // The casing round the Lodge’s window on the east wall: two jambs, a head over them and a sill under them, which reaches farther into the hall. Their backs lie on the wall’s face, so none shares a face with the opening’s sides.
    const [windowNorth, windowSouth] = corridorHallWindow.z
    const [windowBottom, windowTop] = corridorHallWindow.y.map(y => y - floorY)
    const {width, proud, sill, sillHeight} = windowCasing
    const front = faceX - proud
    /** how far the jambs and head reach over the opening’s edge: over the lining’s end and 3 mm past it over the glass, so none of their faces lies in the lining’s planes */
    const lap = lodgeWindow.lining + 0.003
    /** the window’s own bottom, on top of its lining, which the sill continues as a stool, standing 3 mm proud of it, so the end of the lining buried in it never shares its top */
    const stool = windowBottom + lodgeWindow.lining + 0.003
    timbers.push(
      timber([[front, stool, windowNorth - width], [faceX, windowTop - lap, windowNorth + lap]], 1),
      timber([[front, stool, windowSouth - lap], [faceX, windowTop - lap, windowSouth + width]], 1),
      timber([[front - 0.008, windowTop - lap, windowNorth - width - 0.02], [faceX, windowTop + width, windowSouth + width + 0.02]], 2),
      // Down past the opening’s foot, so it closes the opening under the stool.
      timber([[faceX - sill, windowBottom - sillHeight, windowNorth - width - 0.04], [faceX, stool, windowSouth + width + 0.04]], 2),
    )
    // A plank bench on two slab ends with a stretcher between them, against either wall in the middle bay.
    const [benchNorth, benchSouth] = bays[bench.bay]
    const benchZ = (benchNorth + benchSouth) / 2
    const benchFront = faceX - bench.depth
    const legZ = bench.length / 2 - 0.22
    const benchParts = [
      timber([[benchFront, bench.seat - bench.plank, benchZ - bench.length / 2], [faceX - 0.01, bench.seat, benchZ + bench.length / 2]], 2),
      ...[-1, 1].map(side => timber([[benchFront + 0.04, 0, benchZ + side * legZ - bench.leg / 2], [faceX - 0.03, bench.seat - bench.plank, benchZ + side * legZ + bench.leg / 2]], 1)),
      timber([[(benchFront + faceX) / 2 - 0.03, 0.12, benchZ - legZ], [(benchFront + faceX) / 2 + 0.03, 0.19, benchZ + legZ]], 2),
    ]
    timbers.push(...benchParts.flatMap(bothSides))
    this.timber = placed(timbers)!
    // The boarding from wall back to wall back over the plates, from the crown down to them; its underside is the hall’s ceiling. Its slopes run on 1 cm into the plates, so its underside shares no face with theirs.
    const seat = wallPlate.top - 0.01
    const heel = wallPlate.face + 0.01 / slope
    const roofOutline = new Shape([
      new Vector2(-wallPlate.back, seat),
      new Vector2(-heel, seat),
      new Vector2(0, roof.crown),
      new Vector2(heel, seat),
      new Vector2(wallPlate.back, seat),
      new Vector2(wallPlate.back, eaveTop),
      new Vector2(0, ridgeTop),
      new Vector2(-wallPlate.back, eaveTop),
    ])
    if (!((ridgeTop - roof.crown) * Math.cos(pitch) >= roof.thickness)) {
      throw new Error('The Corridor’s roof needs to be at least as thick as its boarding.')
    }
    // Between the gables, its ends buried in them.
    const roofShell = new ExtrudeGeometry(roofOutline, {
      depth: southZ - northZ,
      bevelEnabled: false,
      curveSegments: 1,
    })
    // The gables close the roof’s ends above the tie beams of the end frames, from where they overlap them up to the roof’s outside, 1 cm out into the elbows, so the elbows’ ceilings run into them instead of ending on their faces.
    const gableOutline = new Shape([
      new Vector2(-wallPlate.back, gable.bottom),
      new Vector2(wallPlate.back, gable.bottom),
      new Vector2(wallPlate.back, eaveTop),
      new Vector2(0, ridgeTop),
      new Vector2(-wallPlate.back, eaveTop),
    ])
    const gables = [northZ - 0.01, southZ + 0.01 - gable.thickness].map(from => {
      const gableBoards = new ExtrudeGeometry(gableOutline, {
        depth: gable.thickness,
        bevelEnabled: false,
        curveSegments: 1,
      })
      return gableBoards.translate(0, 0, from)
    })
    this.boarding = placed([roofShell.translate(0, 0, northZ), ...gables])!
  }

  dispose() {
    this.timber.dispose()
    this.boarding.dispose()
  }
}
