import type {Placement} from '../lib/frameGeometry.ts'
import type {PlanePoint} from '../lib/ornaments.ts'
import type {Outline} from './cutters.ts'
import type {CookieDesign} from './designs.ts'

import {lerp} from 'math'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {BufferGeometry, Float32BufferAttribute, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3} from 'three/webgpu'

import {body, numbered} from '../lib/bodies.ts'
import {frameShapeAttribute, ornamentMember, place} from '../lib/frameGeometry.ts'
import scatter from '../lib/scatter.ts'
import {cutters, simplified} from './cutters.ts'

/** where a cookie lies and how */
export type CookieSpot = {
  /** its turn about the frame’s axis, in radians */
  angle: number
  /** which design of the sheet it is */
  design: number
  /** how steeply it rises toward the right and toward the top, lying on the rim of another */
  lean?: PlanePoint
  /** the middle of its underside */
  position: readonly [x: number, y: number, z: number]
  /** tells it apart from others of the same design */
  seed: number
  /** how long it is, in meters */
  size: number
}
/** how thick the dough is rolled out, in meters */
export const cookieThickness = 0.0085
const zAxis = new Vector3(0, 0, 1)
/** The way out of an outline at each of its points, halfway between the sides that meet there. */
const outwards = (outline: Outline) => outline.map(([x, y], i): PlanePoint => {
  const [[ax, ay], [bx, by]] = [outline.at(i - 1)!, outline[(i + 1) % outline.length]]
  const [a, b] = [Math.hypot(x - ax, y - ay), Math.hypot(bx - x, by - y)]
  const [nx, ny] = [(y - ay) / a + (by - y) / b, (ax - x) / a + (x - bx) / b]
  const length = Math.hypot(nx, ny) || 1
  return [nx / length, ny / length]
})
/** Bits of eight faces each, for crumbs and sprinkles that missed: `long` meters long and `thick` meters thick, their `reach` telling them apart. */
export function bits(long: number, thick: number, placements: ReadonlyArray<Placement>) {
  const bit = body(4, 2, (angle, t) => {
    const wide = t % 1 ? thick / 2 : 0
    return [wide * Math.sin(angle), (t - 0.5) * long, wide * Math.cos(angle)]
  })
  return numbered(place(bit, placements), placements.length, copy => [copy, 0, 0])
}

/** Cookies of the designs, each in its spot, their outlines as fine as `detail` leaves them, see {@link simplified}. */
export function laidOut(designs: ReadonlyArray<CookieDesign>, spots: ReadonlyArray<CookieSpot>, detail: number) {
  const parts = spots.map(spot => {
    const part = baked(cutters[designs[spot.design].cutter], spot, detail)
    const [x, y] = spot.lean ?? [0, 0]
    const steep = Math.hypot(x, y)
    const lean = new Quaternion
    if (steep) {
      lean.setFromAxisAngle(new Vector3(y / steep, -x / steep, 0), Math.atan(steep))
    }
    const turn = new Quaternion
    turn.setFromAxisAngle(zAxis, spot.angle)
    const matrix = new Matrix4
    matrix.compose(new Vector3(...spot.position), lean.multiply(turn), new Vector3(1, 1, 1))
    return part.applyMatrix4(matrix)
  })
  const merged = mergeGeometries(parts)
  for (const part of parts) {
    part.dispose()
  }
  return merged
}

/** Twice the area of a triangle, below nought if its corners run clockwise. */
const turns = ([ax, ay]: PlanePoint, [bx, by]: PlanePoint, [cx, cy]: PlanePoint) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
/** The outline drawn in by `by`, or less at a tip too narrow for it, so it never folds over: no point goes near the middle of the largest circle that touches the outline there from within, and every side keeps some of its length. */
function drawnIn(outline: Outline, out: Outline, by: number) {
  const reach = outline.map(([x, y], i) => {
    const [nx, ny] = out[i]
    return outline.reduce((least, [px, py]) => {
      const into = (x - px) * nx + (y - py) * ny
      return into > 1e-9 ? Math.min(least, 0.4 * ((x - px) ** 2 + (y - py) ** 2) / into) : least
    }, by)
  })
  for (let round = 0; round < 6; round++) {
    for (const [i, [x, y]] of outline.entries()) {
      const next = (i + 1) % outline.length
      const [dx, dy] = [outline[next][0] - x, outline[next][1] - y]
      const length = Math.hypot(dx, dy)
      const lost = (reach[next] * (out[next][0] * dx + out[next][1] * dy) - reach[i] * (out[i][0] * dx + out[i][1] * dy)) / length
      const kept = lost > 0.7 * length ? 0.7 * length / lost : 1
      reach[i] = Math.min(reach[i] * kept, reach[next] + 0.5 * length)
      reach[next] = Math.min(reach[next] * kept, reach[i] + 0.5 * length)
    }
  }
  return outline.map(([x, y], i): PlanePoint => [x - out[i][0] * reach[i], y - out[i][1] * reach[i]])
}
/** The outline of a cookie where it lies, seen from the front. */
const outlineOf = (designs: ReadonlyArray<CookieDesign>, {angle, design, position: [px, py], size}: CookieSpot) => {
  const [cos, sin] = [Math.cos(angle) * size, Math.sin(angle) * size]
  return simplified(cutters[designs[design].cutter], 0.04).map(([x, y]): PlanePoint => [px + x * cos - y * sin, py + x * sin + y * cos])
}
const holds = (outline: Outline, x: number, y: number) => {
  let inside = false
  for (let i = 0, last = outline.length - 1; i < outline.length; last = i++) {
    const [ax, ay] = outline[last]
    const [bx, by] = outline[i]
    if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) {
      inside = !inside
    }
  }
  return inside
}
/** how steep a cookie can lie, and in how many steps its slopes are tried */
const slopes = {
  most: 0.17,
  steps: 8,
}

/**
 * Drops cookies one after another onto a `floor` and onto each other: each comes to rest in the slope that brings its middle lowest, touching whatever lies under it. The first lie at the bottom.
 */
export function piled(designs: ReadonlyArray<CookieDesign>, spots: ReadonlyArray<CookieSpot>, floor: (x: number, y: number) => number): Array<CookieSpot> {
  const lying: Array<{
    outline: Outline
    /** how far its outline reaches from its middle at most */
    reach: number
    size: number
    top: (x: number, y: number) => number
    x: number
    y: number
  }> = []
  return spots.map(spot => {
    const {position: [cx, cy], size} = spot
    const outline = outlineOf(designs, spot)
    const probes = [...outline]
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) {
        const [x, y] = [cx + i * 0.12 * size, cy + j * 0.12 * size]
        if (holds(outline, x, y)) {
          probes.push([x, y])
        }
      }
    }
    const near = lying.filter(({x, y, size: other}) => Math.hypot(x - cx, y - cy) < (size + other) * 0.56)
    const bumps = probes.map(([x, y]) => [x - cx, y - cy, Math.max(floor(x, y), ...near.map(other => (Math.hypot(x - other.x, y - other.y) < other.reach && holds(other.outline, x, y) ? other.top(x, y) : -Infinity)))] as const)
    // How high its middle comes to lie at a slope, or anything past `enough` once it is known to lie higher than that.
    const rest = (sx: number, sy: number, enough = Infinity) => {
      let most = -Infinity
      for (const [x, y, z] of bumps) {
        most = Math.max(most, z - sx * x - sy * y)
        if (most > enough) {
          break
        }
      }
      return most
    }
    let best = [rest(0, 0), 0, 0]
    for (let i = -slopes.steps; i <= slopes.steps; i++) {
      for (let j = -slopes.steps; j <= slopes.steps; j++) {
        const [sx, sy] = [i / slopes.steps * slopes.most, j / slopes.steps * slopes.most]
        const height = Math.hypot(sx, sy) > slopes.most ? Infinity : rest(sx, sy, best[0])
        if (height < best[0] - 1e-5) {
          best = [height, sx, sy]
        }
      }
    }
    const [z, sx, sy] = best
    lying.push({
      outline,
      reach: Math.max(...outline.map(([x, y]) => Math.hypot(x - cx, y - cy))),
      size,
      top: (x, y) => z + sx * (x - cx) + sy * (y - cy) + cookieThickness,
      x: cx,
      y: cy,
    })
    return {
      ...spot,
      lean: [sx, sy] as const,
      position: [cx, cy, z] as const,
    }
  })
}

/** The nearest place to a spot where its cookie neither covers the picture, `inner` meters out from it, nor reaches further out than `outer`. */
export function fitted(designs: ReadonlyArray<CookieDesign>, spot: CookieSpot, halfWidth: number, halfHeight: number, inner: number, outer: number): CookieSpot {
  const {position: [px, py, pz]} = spot
  const outline = outlineOf(designs, spot)
  const along = (axis: 0 | 1, at: number, half: number, corner: boolean) => {
    const sign = Math.sign(at)
    const reach = outline.map(point => (point[axis] - at) * sign)
    const [inward, outward] = [-Math.min(...reach), Math.max(...reach)]
    // A cookie on a corner only has to clear the picture one way.
    const least = Math.abs(at) > half && !corner ? half + inner + inward : -Infinity
    return sign * Math.min(half + outer - outward, Math.max(least, Math.abs(at)))
  }
  const corner = Math.abs(px) > halfWidth && Math.abs(py) > halfHeight
  return {
    ...spot,
    position: [along(0, px, halfWidth, corner), along(1, py, halfHeight, corner), pz],
  }
}

/** Which design goes to each place: every one about as often as any other, the same one, and any out of the same cutter, as far from itself as can be. */
export function assorted(designs: ReadonlyArray<CookieDesign>, places: ReadonlyArray<PlanePoint>, salt = 0) {
  const laid: Array<{
    design: number
    x: number
    y: number
  }> = []
  const used = designs.map(() => 0)
  return places.map(([x, y], turn) => {
    const least = Math.min(...used)
    const nearest = (alike: (design: number) => boolean) => Math.min(...laid.filter(({design}) => alike(design)).map(other => Math.hypot(other.x - x, other.y - y)), 0.9)
    const scores = designs.map(({cutter}, design) => 0.05 * scatter(turn * designs.length + design, salt) - 0.4 * (used[design] - least) + nearest(other => other === design) + 0.7 * Math.min(0.35, nearest(other => designs[other].cutter === cutter)))
    const design = scores.indexOf(Math.max(...scores))
    used[design]++
    laid.push({
      design,
      x,
      y,
    })
    return design
  })
}

/** Where `count` small things have fallen, from `inner` to `outer` meters out past the picture, `floor` telling how high it is there. */
export const strewn = (halfWidth: number, halfHeight: number, count: number, inner: number, outer: number, floor: (out: number) => number): Array<Placement> => Array.from({length: count}, (_, i) => {
  const [run, out] = [scatter(i, 21) * (halfWidth + halfHeight), lerp(inner, outer, scatter(i, 23))]
  const [along, sign] = [scatter(i, 22) * 2 - 1, scatter(i, 26) < 0.5 ? 1 : -1]
  const [x, y] = run < halfWidth ? [along * (halfWidth + inner), sign * (halfHeight + out)] : [sign * (halfWidth + out), along * (halfHeight + inner)]
  return {
    angle: scatter(i, 24) * Math.PI * 2,
    position: [x, y, floor(out)],
    scale: 0.7 + 0.7 * scatter(i, 25),
  }
})

/** `count` places evenly spread on the way round the picture, `out` meters out from it with corners of the radius `round`, clockwise, each with the way out from there. */
export function wayRound(halfWidth: number, halfHeight: number, out: number, round: number, count: number, from = 0) {
  const [a, b] = [Math.max(0.001, halfWidth + out - round), Math.max(0.001, halfHeight + out - round)]
  const bend = Math.PI / 2 * round
  const runs = [2 * a, bend, 2 * b, bend, 2 * a, bend, 2 * b, bend]
  const total = runs.reduce((sum, run) => sum + run, 0)
  const corners = [[a, b], [a, -b], [-a, -b], [-a, b]] as const
  return Array.from({length: count}, (_, i) => {
    let left = (i + from) / count % 1 * total
    let run = 0
    while (left > runs[run]) {
      left -= runs[run++]
    }
    const side = Math.floor(run / 2)
    const [cx, cy] = corners[side]
    const turned = side * Math.PI / 2 + (run % 2 ? left / round : 0)
    const [nx, ny] = [Math.sin(turned), Math.cos(turned)]
    const back = run % 2 ? 0 : runs[run] - left
    return {
      out: [nx, ny] as const,
      position: [cx + nx * round - ny * back, cy + ny * round + nx * back] as const,
    }
  })
}

/**
 * A cookie of a design, cut out of dough and baked: straight sides, a round shoulder and a flat top, its underside left out. Its `uv` are its own coordinates in units of its length, by which the material finds its icing, `cavity` tells how near its rim a point lies, `reach` its seed and `openingHalf` its size.
 */
function baked(cutter: Outline, {design, seed, size}: Pick<CookieSpot, 'design' | 'seed' | 'size'>, detail: number) {
  const outline = simplified(cutter, detail)
  const outward = outwards(outline)
  const top = drawnIn(outline, outward, 0.0055 / size)
  const rings = [
    {
      at: outline,
      height: 0,
      lift: 0,
      rim: 1,
    },
    {
      at: outline,
      height: cookieThickness * 0.62,
      lift: 0.55,
      rim: 0.85,
    },
    {
      at: top,
      height: cookieThickness,
      lift: 1,
      rim: 0,
    },
  ]
  const position: Array<number> = []
  const normal: Array<number> = []
  const uv: Array<number> = []
  const shape: Array<number> = []
  const corner = (ring: number, i: number) => {
    const {at, height, lift, rim} = rings[ring]
    const [x, y] = at[i % outline.length]
    const [ox, oy] = outward[i % outline.length]
    const flat = Math.sqrt(1 - lift * lift)
    position.push(x * size, y * size, height)
    normal.push(ox * flat, oy * flat, lift)
    uv.push(x, y)
    shape.push(ornamentMember + design, seed, rim, size)
  }
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < outline.length; i++) {
      const next = (i + 1) % outline.length
      // At a sharp tip, only one way of halving the shoulder leaves both halves facing out.
      const halves = ring && turns(outline[i], top[next], top[i]) <= 0 ? [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]] : [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]
      for (const [up, along] of halves) {
        corner(ring + up, i + along)
      }
    }
  }
  for (const face of ShapeUtils.triangulateShape(top.map(([x, y]) => new Vector2(x, y)), [])) {
    if (Math.abs(turns(top[face[0]], top[face[1]], top[face[2]])) < 1e-6) {
      continue
    }
    for (const i of face) {
      corner(2, i)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute(frameShapeAttribute, new Float32BufferAttribute(shape, 4))
  return geometry
}
