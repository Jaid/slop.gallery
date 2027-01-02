import type {OutsideCorner, Wall, WallOpening} from '../placement/wallGeometry.ts'

import {vec2} from 'math'

import {wallPosition} from '../placement/wallGeometry.ts'
import {baseboardCapFront, baseboardCapHeight, corniceBands, defaultBaseboardHeight, wallFace} from './architectureDimensions.ts'

type Point = readonly [number, number]
/** one of a wall’s two ends, as it stands in the world */
type WallEnd = {
  /** the height of the wall’s foot here, which a raking wall’s two ends differ in */
  foot: number
  /** the direction the wall’s face looks in here, in world xz */
  inward: Point
  /** world xz of the end of its center line */
  point: Point
  /** −1 its −x end and 1 its +x end */
  side: -1 | 1
  /** the direction from here along the wall, in world xz */
  toward: Point
  wall: Wall
}
/** two ends that meet round the air in front of both of their walls */
type Corner = {
  /** less than π at an inside corner and more at an outside one, in radians */
  angle: number
  /** how far each end’s wall runs on past the other’s center line */
  insets: readonly [number, number]
  other: WallEnd
}
/** a corner that both of its walls turn */
type Turn = Corner & {
  outside: boolean
  /** how far the corner’s bisector leads along its walls per meter out of them */
  slant: number
}

const tolerance = 1e-6
/** how far a miter may slant per meter out of its walls, at an angle of 28° between them */
const sharpestSlant = 4
/** rounded, so a right angle comes out as exactly 1, equal walls share one cut and no end is cut by rounding errors */
const rounded = (value: number) => Math.round(value * 1e9) / 1e9 || 0
/** how far the farthest band of a cornice stands out of its wall’s center line */
const corniceFront = Math.max(...corniceBands.map(({front}) => front))
/** how far a wall’s baseboard stands out of its center line */
const baseboardFront = (wall: Wall) => (wall.baseboardSection ? Math.max(...wall.baseboardSection.map(([front]) => front)) : baseboardCapFront)
const hasCornice = (wall: Wall) => wall.trimStyle !== 'none' && wall.cornice !== false
/** how far bands mitered through the corner slant back, or run on where it is negative */
const miter = ({outside, slant}: Turn) => (outside ? -slant : slant)
/** how far the bisector of a corner leads along its walls per meter out of them */
const bisectorSlant = (angle: number) => rounded(Math.abs(1 / Math.tan(angle / 2)))
/**
 * Joins the walls that meet in a corner, so `createArchitectureGeometry` cuts their ends to each other.
 *
 * In an inside corner, both walls run their trim to the corner, where the bands would otherwise overlap and share their tops, bottoms and fronts. Mitered along the corner’s bisector, 45° in a right angle, the two bands only touch along the miter.
 * Round an outside corner, the walls’ ends would otherwise leave open the wedge between them, as deep as they and their trim stand out of their center lines. There, plaster and trim both run on to the bisector.
 * Baseboards and cornices are joined each for themselves, wherever both walls have the same one at the same height. Round an outside corner, one without a counterpart runs on square to the line of the other wall’s face instead, and the same goes for both if they differ.
 * Where a wall is opened down to the floor right at a corner, its own baseboard is all but cut away there and stays square. The other’s runs on into whatever continues past the opening, mitered with that if it turns there. Round an outside corner, the two then run over what is left of the opened wall’s, which ends before it.
 */
export default function miterCorners(walls: ReadonlyArray<Wall>): Array<Wall> {
  // Marks from an earlier pass are recomputed, not kept.
  const bare = walls.map(({miters: _, baseboardInsets: _baseboardInsets, baseboardMiters: _baseboardMiters, outsideCorners: _outsideCorners, ...wall}): Wall => wall)
  const pairs = bare.map(wallEnds)
  const ends = pairs.flat()
  const closed = ends.filter(end => !openingAt(end))
  return bare.map((wall, index) => {
    const joints = pairs[index].map(end => endJoint(end, ends, closed))
    const miters = [joints[0].band, joints[1].band] as const
    const baseboardMiters = [joints[0].baseboard, joints[1].baseboard] as const
    const baseboardInsets = [baseboardInset(pairs[index][0], closed), baseboardInset(pairs[index][1], closed)] as const
    const outsideCorners = [joints[0].corner, joints[1].corner] as const
    return {
      ...wall,
      ...miters.some(Boolean) ? {miters} : {},
      ...baseboardMiters.some((slant, end) => slant !== miters[end]) ? {baseboardMiters} : {},
      ...baseboardInsets.some(Boolean) ? {baseboardInsets} : {},
      ...outsideCorners.some(Boolean) ? {outsideCorners} : {},
    }
  })
}
function wallEnds(wall: Wall): [WallEnd, WallEnd] {
  const end = (side: -1 | 1): WallEnd => {
    const u = side * wall.width / 2
    const [x, foot, z] = wallPosition(wall, u, wall.center[1] + (wall.slope ?? 0) * u, 0)
    const rotation = wall.rotation - (wall.curveRadius ? u / wall.curveRadius : 0)
    const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)]
    return {
      wall,
      side,
      point: [x, z],
      foot,
      toward: [-side * cos, side * sin],
      inward: [sin, cos],
    }
  }
  return [end(-1), end(1)]
}
/** The angle from one wall end to another through the air in front of the first one, over 0 and up to a full turn, which leads back to the wall itself or to one back to back with it. */
function sweep(from: WallEnd, to: WallEnd) {
  const angle = Math.atan2(vec2.dot(to.toward, from.inward), vec2.dot(to.toward, from.toward))
  return angle > tolerance ? angle : angle + Math.PI * 2
}
/** how far in from both ends their center lines cross */
function crossing(a: WallEnd, b: WallEnd): readonly [number, number] | undefined {
  const determinant = a.toward[0] * b.toward[1] - a.toward[1] * b.toward[0]
  if (Math.abs(determinant) < tolerance) {
    return
  }
  const [dx, dz] = [b.point[0] - a.point[0], b.point[1] - a.point[1]]
  return [(dx * b.toward[1] - dz * b.toward[0]) / determinant, (dx * a.toward[1] - dz * a.toward[0]) / determinant]
}
/**
 * The other end as it meets this one, if it does: with a shared endpoint, or round an outside corner that one or both of the walls run on past to close their plaster, like those of a passage’s elbow, up to the line of the other’s face.
 * A wall facing away has to share the endpoint, where it still closes off the air in front of this one, and so does a curved one, which past the corner would already have turned on.
 */
function meeting(end: WallEnd, other: WallEnd): Corner | undefined {
  const distance = vec2.distance(end.point, other.point)
  // Walls end within a few centimeters of a corner they share; the rest are far apart or stand on other floors.
  if (distance > 1 || end.foot > other.foot + other.wall.height + 0.3 - tolerance || other.foot > end.foot + end.wall.height + 0.3 - tolerance) {
    return
  }
  const angle = sweep(end, other)
  if (distance < tolerance) {
    return {
      other,
      angle,
      insets: [0, 0],
    }
  }
  if (end.side === other.side || angle < Math.PI + tolerance || end.wall.curveRadius || other.wall.curveRadius) {
    return
  }
  const insets = crossing(end, other)
  const reach = wallFace * bisectorSlant(angle)
  return insets?.every(inset => inset > -tolerance && inset < reach + tolerance) ? {
    other,
    angle,
    insets: [rounded(insets[0]), rounded(insets[1])],
  } : undefined
}
/** What the air in front of the wall runs up against round its end: the first of the others there, or several in one line, whether they face it or not. */
function neighbors(end: WallEnd, ends: ReadonlyArray<WallEnd>) {
  const corners = ends.flatMap(other => (other.wall === end.wall ? [] : meeting(end, other) ?? []))
  const nearest = Math.min(...corners.map(({angle}) => angle))
  return corners.filter(({angle}) => angle < nearest + tolerance)
}
/** how high the wall’s floor contact lies over its foot at its end, or undefined if it doesn’t lie level for `length` meters in from it */
function endContact({wall, side}: WallEnd, length: number) {
  const profile = side < 0 ? wall.baseboardProfile : wall.baseboardProfile?.toReversed()
  if (!profile) {
    return 0
  }
  const [[, height]] = profile
  for (const [u, y] of profile) {
    if (Math.abs(y - height) > tolerance) {
      return
    }
    if (wall.width / 2 - side * u >= length) {
      break
    }
  }
  return height
}
/**
 * Whether bands cut back or run on at the end still hold their height there. Round an outside corner they turn level, whatever their walls do: only a raking wall that already runs on past it lies at another height where it turns.
 * An inside corner cuts into the run of both walls, which has to be level and straight that far.
 */
function joinable({wall}: WallEnd, inset: number, outside: boolean) {
  return wall.trimStyle !== 'none' && (outside ? !wall.slope || inset < tolerance : !wall.slope && !wall.curveRadius)
}
/** What the baseboards of two walls have to share to meet in one miter: their section, hung from the same top. How deep their feet are buried, like that of a stringer under the steps, makes no difference. */
function baseboardKey(end: WallEnd, inset: number, outside: boolean, slant: number) {
  const {wall, foot} = end
  const contact = endContact(end, outside ? 0 : slant * baseboardFront(wall))
  if (contact === undefined || !joinable(end, inset, outside)) {
    return
  }
  const section = wall.baseboardSection
  const height = section?.at(-1)![1] ?? wall.baseboardHeight ?? defaultBaseboardHeight
  return JSON.stringify([rounded(foot + contact + height).toFixed(6), wall.trimStyle ?? 'classic', section ?? wall.baseboardCapHeight ?? baseboardCapHeight])
}
/** What the cornices of two walls have to share to meet in one miter, or undefined without one that can. */
function corniceKey(end: WallEnd, inset: number, outside: boolean) {
  const {wall, foot} = end
  return hasCornice(wall) && joinable(end, inset, outside) ? JSON.stringify([rounded(foot + wall.height).toFixed(6), wall.trimStyle ?? 'classic']) : undefined
}
/** how much of the wall is left between its end and the opening */
function beside({wall, side}: WallEnd, hole: WallOpening) {
  return wall.width / 2 - side * hole.u - hole.width / 2
}
/** The opening down to the wall’s foot that starts within its face’s depth of its end, if there is one: it cuts away the whole of the wall’s baseboard there, mitered or not. */
function openingAt(end: WallEnd) {
  return end.wall.holes?.find(hole => !hole.bottom && beside(end, hole) <= wallFace + tolerance)
}
/** The corner the wall turns here together with the next one, or undefined where it ends free, runs on in line or stands back to back with another. */
function turn(end: WallEnd, ends: ReadonlyArray<WallEnd>): Turn | undefined {
  // Both walls have to be the first the air between them runs up against, so neither joins one behind a third, like the side wall of a tunnel behind the wall its mouth opens in.
  const corner = neighbors(end, ends).find(({other}) => other.side !== end.side && neighbors(other, ends).some(back => back.other === end))
  // Walls folded back sharply would draw their miter out into a spike.
  if (!corner || Math.abs(Math.sin(corner.angle)) < tolerance || bisectorSlant(corner.angle) > sharpestSlant) {
    return
  }
  return {
    ...corner,
    outside: corner.angle > Math.PI,
    slant: bisectorSlant(corner.angle),
  }
}
/** Whether both walls of a corner have the same of what `key` tells of, and room for a miter through it, `front` meters out of them. One that cuts back further than to the middle of either wall could cross the one at its other end. */
function matches(end: WallEnd, {insets, other, outside, slant}: Turn, key: (end: WallEnd, inset: number, outside: boolean, slant: number) => string | undefined, front: (wall: Wall) => number) {
  const own = key(end, insets[0], outside, slant)
  return own !== undefined && own === key(other, insets[1], outside, slant) && (outside || [end, other].every(({wall}) => slant * front(wall) <= wall.width / 2))
}
/** How the wall ends here: the outside corner it turns and how far its bands slant back, its cornice first and its baseboard second. `closed` are the ends without an opening down to the floor right at them. */
function endJoint(end: WallEnd, ends: ReadonlyArray<WallEnd>, closed: ReadonlyArray<WallEnd>): {
  band: number
  baseboard: number
  corner: OutsideCorner | null
} {
  // Past an opening right at the corner, the baseboard meets whatever continues on its other side.
  const foot = closed.includes(end) ? turn(end, closed) : undefined
  const baseboard = foot && matches(end, foot, baseboardKey, baseboardFront) ? miter(foot) : 0
  const corner = turn(end, ends)
  // An opening right at an outside corner has the other wall’s end for its jamb.
  if (!corner || corner.outside && !(closed.includes(end) && closed.includes(corner.other))) {
    return {
      band: 0,
      baseboard,
      corner: null,
    }
  }
  // Without cornices, nothing but the baseboards tells how the corner is joined.
  const joined = hasCornice(end.wall) || hasCornice(corner.other.wall) ? matches(end, corner, corniceKey, () => corniceFront) : matches(end, corner, baseboardKey, baseboardFront)
  return {
    band: joined ? miter(corner) : 0,
    baseboard,
    corner: corner.outside ? {
      inset: corner.insets[0],
      slant: corner.slant,
    } : null,
  }
}
/**
 * How far in from its end the wall’s baseboard starts, if the baseboards of two other walls, mitered round an outside corner past the opening right at the end, run over all that is left of it beside the opening: a quarter of the way into the opening, where the cut takes the rest.
 * Left standing inside them, it would share their tops and fronts.
 */
function baseboardInset(end: WallEnd, closed: ReadonlyArray<WallEnd>) {
  const hole = openingAt(end)
  if (!hole) {
    return 0
  }
  const width = beside(end, hole)
  const front = baseboardFront(end.wall)
  const isBuried = closed.some(first => {
    const corner = vec2.distance(end.point, first.point) < tolerance ? turn(first, closed) : undefined
    if (!corner?.outside || !matches(first, corner, baseboardKey, baseboardFront) || baseboardKey(end, 0, true, corner.slant) !== baseboardKey(first, corner.insets[0], true, corner.slant)) {
      return false
    }
    // The corner of it that stands out farthest lies behind the fronts of both.
    return [first, corner.other].every(({inward}) => width * vec2.dot(end.toward, inward) + front * vec2.dot(end.inward, inward) <= front + tolerance)
  })
  return isBuried ? width + hole.width / 4 : 0
}
