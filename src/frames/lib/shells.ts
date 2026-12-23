import type {Placement} from './frameGeometry.ts'
import type {FrameSurface} from './materials/frameAttributes.ts'
import type {PlanePoint, RestingSurface, SheetOptions} from './ornaments.ts'
import type {Node} from 'three/webgpu'

import {float} from 'three/tsl'

import leanNormals from './leanNormals.ts'
import {sheet, smoothPath} from './ornaments.ts'

/** a scallop shell standing on its hinge */
export type Scallop = {
  /** how high its back arches over the hinge */
  height: number
  /** from the hinge to the middle of its rim */
  radius: number
  ribs: number
  /** half of its fan, in radians */
  spread: number
}
/** an acanthus leaf lying along a path */
export type Frond = {
  /** how high its lobes stand over what it lies on */
  height: number
  lobes: number
  /** half its width across the broadest lobes */
  width: number
}

type Float = Node<'float'>

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** The moulding with its narrow hollows filled in, for an ornament to lie across instead of sinking into every one. */
export const spanning = (rest: RestingSurface, reach = 0.012): RestingSurface => (x, y) => Math.max(...[-1, -0.5, 0, 0.5, 1].flatMap(step => [rest(x + step * reach, y), rest(x, y + step * reach)]))

/**
 * A scallop fanning out from its hinge at the origin toward +y, its back to the viewer. The ribs swell toward the rim, which curls up into a lip and turns under, so the shell stands clear of the moulding behind it instead of ending in a wall. Its `uv` are the share across the fan and the share from the hinge to where the underside ends.
 */
export function scallop({height, radius, ribs, spread}: Scallop, detail: number, {foot = height * 0.36, perRib = 4, rings = 5, ...options}: SheetOptions & {
  /** how far behind the hinge its underside meets the moulding */
  foot?: number
  perRib?: number
  rings?: number
} = {}) {
  const columns = ribs * perRib * detail
  const rows = rings * detail
  return leanNormals(sheet(columns, rows + 2, (column, row) => {
    const u = column / columns
    const s = Math.abs(u * 2 - 1)
    const crest = (0.5 - 0.5 * Math.cos(u * ribs * 2 * Math.PI)) ** 0.75
    const t = Math.min(1, row / rows)
    const angle = (u * 2 - 1) * spread
    const outline = radius * (1 - 0.24 * s ** 3) * (0.945 + 0.055 * crest)
    const back = Math.sin(Math.PI / 2 * Math.min(1, t / 0.46)) * (1 - 0.6 * smooth(0.4, 1, t)) + 0.17 * smooth(0.84, 1, t)
    const rib = 0.38 * smooth(0, 0.4, t) * (crest - 0.6) * (0.5 + 0.5 * t)
    // Behind the lip the underside runs back in to the foot of the shell.
    const share = row === rows + 2 ? 0.42 : (row === rows + 1 ? 0.965 : t)
    const z = row === rows + 2 ? -foot : height * (back + rib) * (1 - 0.2 * s ** 2) - (row === rows + 1 ? height * 0.17 : 0)
    return [Math.sin(angle) * outline * share, Math.cos(angle) * outline * share, z]
  }, {
    cavity: (column, row) => {
      const crest = 0.5 - 0.5 * Math.cos(column / columns * ribs * 2 * Math.PI)
      return row > rows ? 0.9 : 0.62 - crest * 1.25 - 0.25 * smooth(0.8, 1, row / rows)
    },
    pole: true,
    ...options,
  }))
}

/** The fine growth lines of a scallop and the polished crest along each rib, as a height from 0 to 1 over its own `uv`. */
export function scallopCarving(surface: FrameSurface, ribs: number, lines = 7): Float {
  const crest = surface.along.mul(ribs * 2 * Math.PI).cos().mul(-0.5).add(0.5)
  const ring = surface.across.add(crest.mul(0.022)).mul(lines).fract()
  const step = ring.smoothstep(0, 0.78).mul(ring.smoothstep(1, 0.8)).mul(surface.across.smoothstep(0.34, 0.76))
  return float(0.46).add(crest.pow(0.7).mul(0.36)).add(step.mul(0.17))
}

/** The point a share of the way along a path of points, and the direction it runs in there. */
function follow(path: ReadonlyArray<PlanePoint>) {
  const lengths = [0]
  for (const [index, [x, y]] of path.entries()) {
    if (index) {
      lengths.push(lengths[index - 1] + Math.hypot(x - path[index - 1][0], y - path[index - 1][1]))
    }
  }
  return (share: number) => {
    const distance = Math.min(1, Math.max(0, share)) * lengths.at(-1)!
    const index = Math.min(path.length - 2, Math.max(0, lengths.findLastIndex(length => length <= distance)))
    const [[ax, ay], [bx, by]] = [path[index], path[index + 1]]
    const length = lengths[index + 1] - lengths[index]
    const t = (distance - lengths[index]) / length
    return {
      point: [ax + (bx - ax) * t, ay + (by - ay) * t] as const,
      run: [(bx - ax) / length, (by - ay) / length] as const,
    }
  }
}
/** how far along a leaf its lobes lie: they crowd together toward the tip */
const lobeShare = (phase: number) => phase ** (1 / 0.86)

/**
 * An acanthus leaf along a smooth curve in the frame’s plane, from its stalk to its tip, resting on the moulding. Its lobes lean forward and roll up at their edges, the tip lifts off and curls. The mesh has a ring in every cleft, so even the plainest cut keeps its outline. Its `uv` are the share of its lobes passed along it and the share across it.
 */
export function frond(points: ReadonlyArray<PlanePoint>, {height, lobes, width}: Frond, rest: RestingSurface, {detail = 1, foot = (x, y) => rest(x, y) - 0.003, sides = 2, steps = 3, ...options}: SheetOptions & {
  detail?: number
  foot?: RestingSurface
  /** how many pieces across it and along each lobe, before the detail */
  sides?: number
  steps?: number
} = {}) {
  const at = follow(smoothPath(points, 16))
  const columns = lobes * steps * detail
  const across = sides * detail
  const lobeAt = (column: number) => Math.abs(Math.sin(Math.PI * column / (steps * detail))) ** 0.62
  return leanNormals(sheet(columns, across + 2, (column, row) => {
    const t = lobeShare(column / columns)
    const v = Math.min(1, Math.max(-1, (row - 1) / across * 2 - 1))
    const {point: [x, y], run: [dx, dy]} = at(t)
    const lobe = lobeAt(column)
    const body = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)) ** 0.7
    const half = width * body * (0.6 + 0.4 * lobe) * (1 - smooth(0.9, 1, t) * 0.75)
    // Every lobe points toward the tip.
    const lean = Math.abs(v) ** 1.4 * width * 0.42 * body * (1 - smooth(0.8, 1, t))
    const [px, py] = [x - dy * v * half + dx * lean, y + dx * v * half + dy * lean]
    if (row === 0 || row === across + 2) {
      return [px, py, foot(px, py)]
    }
    const rib = Math.exp(-((v / 0.2) ** 2)) * 0.3
    const roll = 0.55 * Math.abs(v) ** 2.2 * (0.35 + 0.65 * lobe)
    return [px, py, rest(px, py) + height * ((0.35 + rib + roll) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.05))) + 0.62 * smooth(0.7, 1, t))]
  }, {
    cavity: (column, row) => {
      const v = Math.min(1, Math.abs((row - 1) / across * 2 - 1))
      return row === 0 || row === across + 2 ? 0.8 : 0.34 - 0.75 * Math.exp(-((v / 0.2) ** 2)) - (v > 0.6 ? 0.9 * (lobeAt(column) - 0.32) : 0)
    },
    ...options,
  }))
}

/** The veins of an acanthus leaf, slanting off its midrib into every lobe, as a height from 0 to 1 over its own `uv`. */
export function frondCarving(surface: FrameSurface, lobes: number): Float {
  const side = surface.across.mul(2).sub(1).abs()
  const slant = surface.along.mul(lobes).sub(side.mul(0.34))
  const cleft = slant.fract().sub(0.5).abs().mul(2).smoothstep(0.78, 1).mul(side.smoothstep(0.24, 0.8))
  const veins = slant.mul(3).fract().sub(0.5).abs().mul(2).smoothstep(0.5, 1).mul(side.smoothstep(0.1, 0.36))
  const midrib = side.smoothstep(0.14, 0.05).mul(0.34).sub(side.smoothstep(0.035, 0).mul(0.26))
  return float(0.62).add(midrib).sub(cleft.mul(0.56)).sub(veins.mul(0.23)).clamp(0, 1)
}

/** The four corners for an ornament drawn at the top right one, around an opening corner at the origin. */
export function cornerMirrors(halfWidth: number, halfHeight: number, z = 0) {
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sx, sy]): Placement => ({
    position: [sx * halfWidth, sy * halfHeight, z],
    scale: [sx, sy, 1],
  }))
}
/** Both sides of all four miters, for an ornament drawn along the top member at the top right corner. */
export function miterMirrors(halfWidth: number, halfHeight: number, z = 0) {
  return cornerMirrors(halfWidth, halfHeight, z).flatMap((placement): Array<Placement> => {
    const [sx, sy] = placement.scale as readonly [number, number, number]
    return [placement, {
      ...placement,
      angle: Math.PI / 2,
      scale: [sy, -sx, 1],
    }]
  })
}
/** The four corners for an ornament that stands on +y, turned out along the miters, `reach` out along both members. */
export function miters(halfWidth: number, halfHeight: number, reach: number, z: number) {
  return cornerMirrors(halfWidth, halfHeight).map(({scale}): Placement => {
    const [sx, sy] = scale as readonly [number, number, number]
    return {
      position: [sx * (halfWidth + reach), sy * (halfHeight + reach), z],
      angle: Math.atan2(-sx, sy),
    }
  })
}
