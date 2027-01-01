import type StairFlight from '../stairs/StairFlight.ts'
import type Passage from './Passage.ts'
import type {PassageCutout} from './Passage.ts'
import type {TimberSpan} from './timberLayout.ts'

import {Brush, Evaluator, SUBTRACTION} from 'three-bvh-csg'
import {BoxGeometry, BufferGeometry, ExtrudeGeometry, Matrix4, MeshBasicNodeMaterial, Shape, Vector2} from 'three/webgpu'
import {withWoodGrain} from 'wood-materials'

import {mergeParts} from '../../geometry.ts'
import squaredGrain from '../squaredGrain.ts'
import {passageTimberSpans, timberEntranceProjection, timberRibInset, timberRibs} from './timberLayout.ts'

export type {TimberSpan} from './timberLayout.ts'

/** thickness of the boards closing the void behind the knees where a lining ends inside a passage */
const spandrelDepth = 0.04
/** the cosine of how far a segment of a ring may turn from the one before it and still be the same timber, bent: 10° */
const bent = Math.cos(Math.PI / 18)
export function timberProfile(radius: number, height: number, inset: number) {
  const r = radius - inset
  const h = height - inset
  return [
    new Vector2(-r, -0.25),
    new Vector2(-r, h - 1.45),
    new Vector2(-r * 0.78, h - 0.72),
    new Vector2(-r * 0.36, h - 0.18),
    new Vector2(-r * 0.2, h),
    new Vector2(r * 0.2, h),
    new Vector2(r * 0.36, h - 0.18),
    new Vector2(r * 0.78, h - 0.72),
    new Vector2(r, h - 1.45),
    new Vector2(r, -0.25),
  ]
}
/**
 * Extrudes the band between two matching polylines, segment by segment.
 *
 * With `next`, which numbers timbers, every one gets its grain baked in for a `WoodMaterial`: along its segment, running on wherever the ring only bends, like round an arch, and starting over in a timber of its own behind every miter.
 */
export function timberRing(inside: Array<Vector2>, outside: Array<Vector2>, depth: number, distance: number, transform: Matrix4, next?: () => number) {
  const parts: Array<BufferGeometry> = []
  const tangents = inside.slice(1).map((point, i) => point.clone().sub(inside[i]).normalize())
  /** whether the segments before and after a corner of the ring are one timber */
  const runsOn = (corner: number) => corner > 0 && corner < tangents.length && tangents[corner - 1].dot(tangents[corner]) > bent
  let seed = 0
  let reached = 0
  for (let i = 1; i < inside.length; i++) {
    const a = inside[i - 1]
    const b = inside[i]
    const shape = new Shape([a, b, outside[i], outside[i - 1]])
    const geometry = new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
    })
    if (next) {
      const tangent = tangents[i - 1]
      const length = a.distanceTo(b)
      if (!runsOn(i - 1)) {
        seed = next()
        reached = 0
      }
      const start = reached
      withWoodGrain(geometry, (x, y, z) => {
        const along = (x - a.x) * tangent.x + (y - a.y) * tangent.y
        const out = (x - a.x) * tangent.y - (y - a.y) * tangent.x
        // Every point is a corner of the band. Where the timber runs on, both segments give it the same place along the fibers; a miter cuts straight through them.
        const atStart = Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - outside[i - 1].x, y - outside[i - 1].y)) < 1e-4
        const bend = atStart ? (runsOn(i - 1) ? 0 : undefined) : (runsOn(i) ? length : undefined)
        return [start + (bend ?? along), out * 0.83 + z * 0.57]
      }, seed)
      reached += length
    }
    parts.push(geometry.translate(0, 0, distance).applyMatrix4(transform))
  }
  return parts
}
/**
 * Boards up the two upper corners between a ring’s chamfered outside and the square passage around it, at a lining end within a passage.
 *
 * Behind the knees, the square passage leaves a triangular void along the whole span. Where the lining stops at an open elbow, that void would be seen end-on, all the way to whatever closes it meters away.
 */
export function timberSpandrels(outside: ReadonlyArray<Vector2>, depth: number, distance: number, transform: Matrix4) {
  const knee = outside.at(-2)!
  const crown = outside.at(-5)!
  return [-1, 1].map(side => {
    const point = ({x, y}: Vector2) => new Vector2(x * side, y)
    // ExtrudeGeometry normalizes the winding of the mirrored outlines.
    const shape = new Shape([...outside.slice(-5, -1).map(point), new Vector2(knee.x * side, crown.y)])
    const geometry = new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
    })
    return geometry.translate(0, 0, distance).applyMatrix4(transform)
  })
}
/** Cut both the lining and projecting ribs, sharing the resulting surface with collision. */
function cutTimber(geometry: BufferGeometry, cutouts: ReadonlyArray<PassageCutout>) {
  if (!cutouts.length || !geometry.hasAttribute('position')) {
    return geometry
  }
  const evaluator = new Evaluator
  evaluator.useGroups = false
  evaluator.attributes = Object.keys(geometry.attributes)
  const material = new MeshBasicNodeMaterial
  const brushes: Array<Brush> = []
  const brush = (part: BufferGeometry) => {
    const result = new Brush(part, material)
    result.updateMatrixWorld(true)
    brushes.push(result)
    return result
  }
  let retained: BufferGeometry | undefined
  try {
    let result = brush(geometry)
    for (const {position, size} of cutouts) {
      const cutoutBox = withWoodGrain(new BoxGeometry(...size), squaredGrain(1))
      const cutter = brush(cutoutBox.translate(...position))
      result = evaluator.evaluate(result, cutter, SUBTRACTION, brush(new BufferGeometry))
    }
    retained = result.geometry
    retained.computeBoundingBox()
    retained.computeBoundingSphere()
    return retained
  } finally {
    for (const item of brushes) {
      item.disposeCacheData()
      if (item.geometry !== retained) {
        item.geometry.dispose()
      }
    }
    material.dispose()
  }
}

/** Faceted timber portals with mitered knees, a flat crown and continuous plank backing. The portals’ `ribs` carry their grain for a `WoodMaterial`, every post, knee and crown a timber of its own; the `shell` is laid in boards by world position. */
export default class TimberGeometry {
  /** The lining of every span of the passage but those `unlined` by their index, which leave the room to something else, like the Corridor’s framed hall. */
  static passage(passage: Passage, ribCutouts: ReadonlyArray<PassageCutout> = [], unlined: ReadonlyArray<number> = []) {
    return new TimberGeometry(passageTimberSpans(passage).filter((_, span) => !unlined.includes(span)), passage.cutouts, ribCutouts)
  }
  /**
   * The lining over a stair flight, as high over its grade as its headroom: from its top, where it tucks into a room’s wall, to its bottom, or with `open` from one open elbow of a passage to another, its corners boarded up at both ends.
   */
  static stairs(stairs: StairFlight, open = false) {
    return new TimberGeometry([
      {
        start: stairs.start,
        end: stairs.end,
        width: stairs.width,
        height: stairs.headroom,
        entryProjection: open ? 0 : timberEntranceProjection,
        spandrels: open,
      },
    ])
  }

  readonly ribs: BufferGeometry

  readonly shell: BufferGeometry

  constructor(spans: ReadonlyArray<TimberSpan>, cutouts: ReadonlyArray<PassageCutout> = [], ribCutouts: ReadonlyArray<PassageCutout> = []) {
    if ([...cutouts, ...ribCutouts].some(cutout => ![...cutout.position, ...cutout.size].every(Number.isFinite) || cutout.size.some(size => size <= 0))) {
      throw new RangeError('Timber cutouts need finite centers and positive dimensions.')
    }
    const sections = spans.map(({start, end, width, height, entryProjection = 0, from = 0, to = Math.hypot(end[0] - start[0], end[2] - start[2]), spandrels = false}) => {
      const dx = end[0] - start[0]
      const dz = end[2] - start[2]
      const length = Math.hypot(dx, dz)
      if (![...start, ...end, width, height, entryProjection, from, to].every(Number.isFinite) || length <= 0 || width <= 0.5 || height <= 2 || entryProjection < 0 || from < 0 || to > length) {
        throw new RangeError('Timber spans need finite endpoints, positive clearance, nonnegative entry projection and trims inside the run.')
      }
      return {
        start,
        end,
        width,
        height,
        entryProjection,
        from,
        to,
        spandrels,
        dx,
        dz,
        length,
      }
    })
    const shells: Array<BufferGeometry> = []
    const ribs: Array<BufferGeometry> = []
    let timbers = 0
    for (const {start, end, width, height, entryProjection, from, to, spandrels, dx, dz, length} of sections) {
      if (to <= from) {
        continue
      }
      const radius = width / 2 - 0.09
      const slopeShear = new Matrix4
      slopeShear.set(1, 0, 0, 0, 0, 1, (end[1] - start[1]) / length, 0, 0, 0, 1, 0, 0, 0, 0, 1)
      const transform = new Matrix4
      transform.makeRotationY(Math.atan2(dx, dz)).multiply(slopeShear)
      transform.setPosition(...start)
      const backing = timberProfile(radius, height, 0)
      const outside = timberProfile(radius, height, -0.18)
      const ribInside = timberProfile(radius, height, timberRibInset)
      // Room entrances project past the structural wall ends like a fitted timber reveal.
      // At internal junctions the ends still butt together without overlapping lengths.
      const front = from - entryProjection
      shells.push(...timberRing(backing, outside, to - front, front, transform))
      // Lining ends at an open elbow show the void behind the knees end-on; room entrances are closed by the room wall.
      const spandrel = Math.min(spandrelDepth, (to - front) / 2)
      if (spandrels || from > 0) {
        shells.push(...timberSpandrels(outside, spandrel, front, transform))
      }
      if (spandrels || to < length) {
        shells.push(...timberSpandrels(outside, spandrel, to - spandrel, transform))
      }
      for (const [ribStart, ribEnd] of timberRibs(front, to)) {
        // Meet the lining exactly; penetrating it creates coincident exposed end caps.
        ribs.push(...timberRing(ribInside, backing, ribEnd - ribStart, ribStart, transform, () => timbers++))
      }
    }
    this.shell = cutTimber(shells.length ? mergeParts(shells) : new BufferGeometry, cutouts)
    try {
      this.ribs = cutTimber(ribs.length ? mergeParts(ribs) : new BufferGeometry, [...cutouts, ...ribCutouts])
    } catch (error) {
      this.shell.dispose()
      throw error
    }
  }

  dispose() {
    this.shell.dispose()
    this.ribs.dispose()
  }
}
