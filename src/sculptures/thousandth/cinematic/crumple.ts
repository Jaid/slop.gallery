import type {CarvedPart} from '../../lib/Carving.ts'
import type {Press} from '../pleats.ts'
import type {Vector3} from 'three/webgpu'

import {clamp, lerp, smoothstep} from 'math'

import randomOf from '#src/lib/randomOf.ts'

import {samples} from '../../lib/sections.ts'

const {abs, ceil, floor, hypot, max, min, sign, sin} = Math

type Spot = readonly [x: number, y: number]

/** an edge of a panel, in its plane */
type Edge = {
  from: Spot
  /** toward the middle of the panel */
  inward: Spot
  isCut: boolean
  length: number
  way: Spot
}

/** a wrinkle that starts at an edge and runs out into the paper */
type Dent = {
  /** how far from the edge it ends */
  depth: number
  edge: Edge
  /** negative if it is pushed in */
  height: number
  start: Spot
  way: Spot
  /** half as wide as it is where it ends */
  width: number
}

/** the greatest distance of a triangle from the paper that is left alone, the shortest edge that is worth dividing and the longest one that is trusted without a look at what lies beside it, in meters */
const tolerance = 0.0002
const finest = 0.006
const coarsest = 0.07
/** where along an edge its distance from the paper is measured */
const shares = samples(11, i => (i + 3) / 16)
/** An edge has the same name from both of its sides. */
const nameOf = (a: number, b: number) => min(a, b) * 2 ** 26 + max(a, b)
/** how far a place is from an edge toward the middle */
const depthAt = (x: number, y: number, {from, inward}: Edge) => (x - from[0]) * inward[0] + (y - from[1]) * inward[1]
/** a ridge with a sharp crest and hollow flanks, as wide as 1 to either side */
const crest = (x: number) => max(0, 1 - abs(x)) ** 2
/** the square of the distance to the nearest of many scattered places, about one to a unit in either direction */
const nearest = (x: number, y: number, seed: number) => {
  let least = Infinity
  for (let i = floor(x) - 1; i < floor(x) + 2; i++) {
    for (let k = floor(y) - 1; k < floor(y) + 2; k++) {
      const place = seed + 57 * i + 1013 * k
      least = min(least, (i + lerp(0.15, 0.85, randomOf(place)) - x) ** 2 + (k + lerp(0.15, 0.85, randomOf(place, 2)) - y) ** 2)
    }
  }
  return least
}
/** Crushed paper consists of flat facets. The distances to two sets of places curve in the same way, so their difference is a plane wherever neither of the nearest ones changes: on a ridge for one set and in a valley for the other. */
const facets = (x: number, y: number, seed: number) => nearest(x, y, seed) - nearest(x, y, seed + 5000)
/** the dents along an edge. Most of them are where the sheet was cut, as nothing holds the paper there. */
const dentsAlong = (edge: Edge, edges: ReadonlyArray<Edge>, seed: number) => {
  const {from, inward, isCut, length, way} = edge
  const count = ceil(length / (isCut ? 0.055 : 0.12))
  return samples(count, (i): Dent => {
    const chance = (salt: number) => randomOf(seed + i, salt)
    const isCorner = isCut && count > 3 && (i === 0 || i === count - 1)
    const at = length * clamp((i + 0.5 + 0.9 * (chance(1) - 0.5)) / count, 0.02, 0.98)
    const start: Spot = [from[0] + at * way[0], from[1] + at * way[1]]
    const slant = 1.3 * (chance(2) - 0.5)
    const norm = hypot(1, slant)
    const along: Spot = [(inward[0] + slant * way[0]) / norm, (inward[1] + slant * way[1]) / norm]
    // It ends before it gets to the other side.
    const room = min(...edges.filter(other => other !== edge).map(other => {
      const toward = -(along[0] * other.inward[0] + along[1] * other.inward[1])
      return toward > 0 ? depthAt(...start, other) / toward : Infinity
    }))
    const reach = min(0.85 * room, isCut ? min(length, lerp(0.06, 0.26, isCorner ? 1 : chance(3) ** 1.5)) : lerp(0.1, 0.26, chance(3) ** 2))
    const width = max(0.02, reach * (isCut ? lerp(0.18, 0.38, chance(6)) : lerp(0.3, 0.6, chance(6))))
    return {
      depth: reach / norm,
      edge,
      // Most are faint and a few are deep, but none is so steep that the paper would fold over.
      height: sign(chance(4) - 0.5) * width * lerp(0.03, isCut ? 0.2 : 0.09, isCorner ? 0.8 : chance(5) ** 1.7),
      start,
      way: along,
      width,
    }
  })
}
/** Tells how far each place of a flat panel is out of its plane once it has been handled. Its folds stay straight. */
const wear = (edges: ReadonlyArray<Edge>, seed: number) => {
  const dents = edges.flatMap((edge, k) => dentsAlong(edge, edges, seed + 100 * k))
  const folds = edges.filter(({isCut}) => !isCut)
  return (x: number, y: number) => {
    const held = folds.reduce((share, fold) => share * smoothstep(0, 0.035, depthAt(x, y, fold)), 1)
    if (held === 0) {
      return 0
    }
    let height = 0
    for (const {depth, edge, height: peak, start, way, width} of dents) {
      const t = max(0, depthAt(x, y, edge) / depth)
      if (t > 1) {
        continue
      }
      // It opens on its way, and the paper beside it gives way to the other side.
      const across = ((y - start[1]) * way[0] - (x - start[0]) * way[1]) / (width * lerp(0.4, 1, t))
      height += peak * (1 - t) ** 1.4 * (crest(across) - 0.4 * crest(across - 1.3) - 0.25 * crest(across + 1.4))
    }
    // Here it was crushed, there it stayed calm.
    const crushed = smoothstep(-0.2, 1, sin(5.3 * x + 1.7 * seed + 1.6 * sin(4.1 * y)) * sin(4.7 * y + 0.9 * seed))
    const broad = lerp(0.0045, 0.013, crushed) * facets(x / 0.15, y / 0.15, seed)
    const small = 0.0028 * crushed ** 2 * facets(x / 0.06, y / 0.06, seed + 300)
    return held * (height + broad + small)
  }
}

type Face = {
  corners: readonly [number, number, number]
  /** whether it is as close to the paper as it should be */
  isSettled: boolean
  /** the number of its panel */
  panel: number
}

/**
 * Presses paper the way hands do. Dents run into it from its edges, and in places it is crushed into flat facets.
 *
 * It starts with as few triangles as the panels have and only divides those that the paper deviates from, always along their longest edge, so none of them becomes a splinter. It is divided where the paper deviates from it the most, so wrinkles become edges, and what is calm stays coarse.
 */
const crumple = (corners: ReadonlyArray<Vector3>, panels: ReadonlyArray<ReadonlyArray<number>>) => {
  const points = corners.map(corner => corner.clone())
  const planes = panels.map((panel, index) => {
    const [origin, next] = panel.map(corner => corners[corner])
    const across = next.clone().sub(origin).normalize()
    const normal = across.clone().cross(corners[panel.at(-1)!].clone().sub(origin)).normalize()
    const up = normal.clone().cross(across)
    const spotOf = (point: Vector3): Spot => [point.dot(across) - origin.dot(across), point.dot(up) - origin.dot(up)]
    const loop = panel.map(corner => spotOf(corners[corner]))
    const edges = loop.map((from, k): Edge => {
      const to = loop[(k + 1) % loop.length]
      const length = hypot(to[0] - from[0], to[1] - from[1])
      const way: Spot = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
      return {
        from,
        inward: [-way[1], way[0]],
        // The outer creases and the ends are free, but only the end that is in sight shows it.
        isCut: k === 1 && panel.length === 4,
        length,
        way,
      }
    })
    const heightAt = wear(edges, 7000 * (index + 1))
    return {
      heightAt: (point: Vector3) => heightAt(...spotOf(point)),
      normal,
    }
  })
  const heights = points.map(() => 0)
  const owners = points.map(() => 0)
  /** how far the paper is from an edge at a share of the way along it */
  const deviationAt = (from: number, to: number, panel: number, share: number) => abs(planes[panel].heightAt(points[from].clone().lerp(points[to], share)) - lerp(heights[from], heights[to], share))
  const deviating = new Map<number, boolean>
  /** Every edge is only measured once, whichever triangles it belongs to. */
  const deviates = (from: number, to: number, panel: number) => deviating.getOrInsertComputed(nameOf(from, to), () => shares.some(share => deviationAt(from, to, panel, share) > tolerance))
  const lengthOf = (from: number, to: number) => points[from].distanceTo(points[to])
  /** the edge from each corner to the next one, the longest first */
  const turn = ({corners: [a, b, c]}: Face) => {
    const [ab, bc, ca] = [lengthOf(a, b), lengthOf(b, c), lengthOf(c, a)]
    if (ab >= bc && ab >= ca) {
      return [a, b, c] as const
    }
    return bc >= ca ? [b, c, a] as const : [c, a, b] as const
  }
  const makeFace = (a: number, b: number, c: number, panel: number): Face => {
    const edges = [[a, b], [b, c], [c, a]] as const
    const longest = max(...edges.map(edge => lengthOf(...edge)))
    return {
      corners: [a, b, c],
      isSettled: longest <= finest || longest <= coarsest && !edges.some(edge => deviates(...edge, panel)),
      panel,
    }
  }
  let faces = panels.flatMap((loop, panel) => samples(loop.length - 2, k => makeFace(loop[0], loop[k + 1], loop[k + 2], panel)))
  while (faces.some(({isSettled}) => !isSettled)) {
    const middles = new Map<number, number>
    const middleOf = (from: number, to: number) => middles.get(nameOf(from, to))
    // Whoever has an edge divided also divides the longest one.
    for (let count = -1; count < middles.size;) {
      count = middles.size
      for (const face of faces) {
        const [a, b, c] = turn(face)
        if (middleOf(a, b) !== undefined || face.isSettled && middleOf(b, c) === undefined && middleOf(c, a) === undefined) {
          continue
        }
        let share = 0.5
        let most = tolerance / 2
        for (const candidate of shares) {
          const deviation = deviationAt(a, b, face.panel, candidate)
          if (!(abs(candidate - 0.5) < 0.16 && deviation > most)) {
            continue
          }
          most = deviation
          share = candidate
        }
        const middle = points[a].clone().lerp(points[b], share)
        middles.set(nameOf(a, b), points.length)
        points.push(middle)
        heights.push(planes[face.panel].heightAt(middle))
        owners.push(face.panel)
      }
    }
    faces = faces.flatMap(face => {
      const {panel} = face
      const [a, b, c] = turn(face)
      const middle = middleOf(a, b)
      if (middle === undefined) {
        return [face]
      }
      const [right, left] = [middleOf(b, c), middleOf(c, a)]
      return [
        ...right === undefined ? [makeFace(middle, b, c, panel)] : [makeFace(middle, b, right, panel), makeFace(middle, right, c, panel)],
        ...left === undefined ? [makeFace(a, middle, c, panel)] : [makeFace(a, middle, left, panel), makeFace(left, middle, c, panel)],
      ]
    })
  }
  return {
    faces,
    points: points.map((point, i) => point.addScaledVector(planes[owners[i]].normal, heights[i])),
  }
}
/** presses a sheet before it gets its thickness */
export const crumpleSheet: Press = (corners, panels) => {
  const {faces, points} = crumple(corners, panels)
  return {
    faces: faces.flatMap(face => face.corners),
    points,
  }
}

/** Presses the skin of a closed form whose faces are all flat. Every one of them keeps its sharp edges, however soft the wrinkles between them are. */
export const crumplePart = (part: CarvedPart) => {
  const {faces, points} = crumple(part.points, samples(part.indices.length / 3, i => part.indices.slice(3 * i, 3 * i + 3)))
  const parted = new Map<string, number>
  part.points = []
  part.indices = faces.flatMap(({corners, panel}) => corners.map(corner => parted.getOrInsertComputed(`${panel} ${corner}`, () => part.points.push(points[corner]) - 1)))
  part.crease = 30
}
