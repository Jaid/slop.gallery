import type {Vector3} from 'three/webgpu'

import {lerp, smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import Frame from './Frame.ts'
import {sides, tau} from './shapes.ts'

const {cos, floor, round, sin} = Math
/** the meridian the beetle holds */
export const held = {
  longitude: 0.046,
  radius: 0.824,
} as const
/** all of them, by how far they are turned around the pole: radius and half the breadth */
const meridians = [[held.longitude, held.radius, 0.037], [0.976, 0.771, 0.022], [-0.91, 0.779, 0.022]]
const hours = 24
/** the band the hours are cut into */
const band = {
  /** half its height */
  half: 0.095,
  inner: 0.822,
  outer: 0.856,
} as const
/** The field of an hour on the band and the star in it, clockwise from the top. Both count from the middle of the hour, in halves of its breadth and of the height of the band. */
const field = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]]
const star = [[0, 0.884], [0.291, 0.306], [0.84, 0], [0.291, -0.306], [0, -0.884], [-0.291, -0.306], [-0.84, 0], [-0.291, 0.306]]
/** the two triangles between each step of two closed lines */
const strip = (one: ReadonlyArray<number>, other: ReadonlyArray<number>) => one.map((from, i) => {
  const next = (i + 1) % one.length
  return [from, one[next], other[i], other[i], one[next], other[next]]
})
/** a rim above the band, whose mate runs below it: radius and height */
const rim = [[0.824, 0.082], [0.879, 0.088], [0.871, 0.105], [0.819, 0.103]]
/** the axle the sun turns on: height and radius */
const lathe = [
  [-0.872, 0],
  [-0.81, 0.078],
  [-0.757, 0.061],
  [-0.717, 0.084],
  [-0.685, 0.078],
  [-0.641, 0.037],
  [-0.587, 0.024],
  [-0.4, 0.024],
  [-0.315, 0.033],
  [0.311, 0.033],
  [0.407, 0.024],
  [0.608, 0.024],
  [0.693, 0.048],
  [0.743, 0.082],
  [0.823, 0.064],
  [0.869, 0.092],
  [0.903, 0.068],
  [0.915, 0.026],
  [1.046, 0],
]

/** The rings of the heavens around the sun: three meridians through the poles of its axle and a ring of hours that is tilted against them. */
export default class Armillary extends CarvedSegment {
  /** the coordinates of the sun, which its axle runs straight up through */
  readonly sky = new Frame(v(0.018, 4.141, -0.294), v(0.175, 1, 0.069))
  private readonly day = new Frame(v(0.018, 4.141, -0.294), v(0.283, 1, -0.118))

  override apply() {
    this.meridians()
    this.hours()
    this.rims()
    this.axle()
  }

  /** a place on a ring through both poles, by its angle from the lower one, its radius and how far it is beside the ring */
  onMeridian(longitude: number, angle: number, radius: number, beside = 0) {
    const out = sin(angle) * radius
    return this.sky.at(out * cos(longitude) - beside * sin(longitude), -cos(angle) * radius, out * sin(longitude) + beside * cos(longitude))
  }

  private axle() {
    this.mesh.carving.loft(detail => curve(lathe, detail).map(([height, radius]) => circle(radius ? 10 * detail : 1, angle => {
      // The knob beneath its point has five lobes.
      return this.sky.around(angle, radius * (1 + 0.21 * smoothstep(0.743, 0.823, height) * cos(5 * angle)), height)
    })), [5, 9, 12, 14])
  }

  /** Cuts a star through the band for every hour. */
  private hours() {
    const {carving} = this.mesh
    const {detail} = carving
    const pitch = tau / hours
    const points: Array<Vector3> = []
    const indices: Array<number> = []
    const known = new Map<string, number>
    /** Neighboring hours share the vertices between them, so the light runs across without a seam. */
    const vertex = (place: Vector3) => known.getOrInsertComputed(place.toArray(new Array<number>).map(value => round(value * 1e7)).join(), () => points.push(place) - 1)
    for (let hour = 0; hour < hours; hour++) {
      /** Its edges are straight, so more detail only divides them. */
      const loop = (corners: ReadonlyArray<ReadonlyArray<number>>, radius: number) => corners.flatMap(([x, y], i) => {
        const [nextX, nextY] = corners[(i + 1) % corners.length]
        return samples(detail, k => vertex(this.day.around((hour + lerp(x, nextX, k / detail) / 2) * pitch, radius, band.half * lerp(y, nextY, k / detail))))
      })
      const [front, frontEdge, backEdge, back] = [loop(field, band.outer), loop(star, band.outer), loop(star, band.inner), loop(field, band.inner)]
      // Above and below the star, the band ends. To its sides, it goes on.
      const ends = strip(back, front).filter((_, i) => [0, 3, 4, 7].includes(floor(i / detail)))
      indices.push(...[...strip(front, frontEdge), ...strip(frontEdge, backEdge), ...strip(backEdge, back), ...ends].flat())
      // A post between two stars and the stone above and below them, so whatever is small enough flies right through.
      carving.collider(sides.flatMap(end => [band.inner, band.outer].flatMap(radius => [[-0.32, 0.056], [0, 0.085], [0.32, 0.056]].map(([x, y]) => this.day.around((hour + 0.5 + x) * pitch, radius, end * y)))))
    }
    carving.part(points, indices, 36)
  }

  /** Each has a broad edge on the outside. None of them passes in front of the sun, as seen from the entrance or through the gate. */
  private meridians() {
    for (const [longitude, radius, half] of meridians) {
      this.mesh.carving.loft(detail => {
        const bar = curve([[0.68, -0.76], [1, 0], [0.68, 0.76], [-0.54, 0.76], [-0.78, 0], [-0.54, -0.76]], detail, {
          closed: true,
          crease: 52,
        })
        return circle(48 * detail, angle => bar.map(([out, beside]) => this.onMeridian(longitude, angle, radius + half * out, half * beside)))
      }, samples(15, i => 3 * (i + 1)), true, 44)
    }
  }

  /** two hoops that hold the band and cover its edges */
  private rims() {
    const {carving} = this.mesh
    const pitch = tau / hours
    for (const end of sides) {
      const section = (angle: number, rows: ReadonlyArray<ReadonlyArray<number>>) => rows.map(([radius, height]) => this.day.around(angle, radius, end * height))
      carving.weave(circle(2 * hours * carving.detail, angle => section(angle, rim)), {
        crease: 39,
        periodic: true,
      })
      for (let i = 0; i < hours; i += 2) {
        carving.collider(samples(5, k => section(pitch * (i + k / 2), [[band.inner, 0.052], [band.outer, 0.052], ...rim.slice(1)])).flat(), 0.00094)
      }
    }
  }
}
