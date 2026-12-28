import type {Vector3} from 'three/webgpu'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import {bell, byBed, mattress} from './places.ts'

const {abs, cos, max, PI, sign, sin} = Math

/** a place in the bed’s own frame and half as thick as the iron is there */
type Ring = readonly [place: Vector3, radius: number]

/** where the head and the foot of the frame stand, and how far to the side its posts are */
const frame = {
  post: 0.46,
  reach: 1.115,
} as const
/** a bar of the same thickness everywhere, whose ends bulge by a hair */
const bar = (places: ReadonlyArray<Vector3>, radius: number): Array<Ring> => {
  const beyond = (end: Vector3, before: Vector3) => end.clone().sub(before).setLength(0.001).add(end)
  return [[beyond(places[0], places[1]), 0], ...places.map((place): Ring => [place, radius]), [beyond(places.at(-1)!, places.at(-2)!), 0]]
}

/** The iron bed of a children’s ward, on casters. Its blanket is gone and the pillow still holds the hollow of a head. */
export default class Bed extends CarvedSegment {
  override apply() {
    this.end(-1, {
      crossbar: 0.66,
      top: 1.24,
    })
    this.end(1, {
      crossbar: 0.58,
      top: 0.87,
    })
    for (const side of [-1, 1]) {
      this.iron(bar([-1, 1].map(end => v(end * frame.reach, 0.335, side * 0.44)), 0.026), v(0, 1, 0), {stations: 8})
      for (const end of [-1, 1]) {
        this.caster(end * frame.reach, side * frame.post)
      }
    }
    this.mattress()
    this.pillow()
  }

  /** the fine creases that run from the hollow of the pillow to its seam */
  protected creases(_isSimple: boolean, turn: number, near: number) {
    return 0.011 * sin(8 * turn + 1.3 * sin(3 * turn)) * bell(near - 1.2, 0.5)
  }

  /** a wheel in its fork under a post, the first thing that says hospital */
  private caster(x: number, z: number) {
    const [ahead, across] = [v(0.8, 0, 0.6), v(-0.6, 0, 0.8)]
    const radius = 0.056
    const crown = v(x, 0.1, z)
    const hub = v(x, radius, z).addScaledVector(ahead, 0.012)
    const down = hub.clone().sub(crown).normalize()
    this.mesh.carving.unite(() => {
      const tread = [[-0.021, 0], [-0.02, 0.76], [-0.013, 0.95], [0, 1], [0.013, 0.95], [0.02, 0.76], [0.021, 0]]
      this.iron(tread.map(([side, share]) => [hub.clone().addScaledVector(across, side), share * radius]), v(0, 1, 0), {stations: 14})
      // A single bar, bent over the wheel from one end of its axle to the other. Both of its tips are round.
      const prong = (side: number, along: number) => crown.clone().addScaledVector(across, 0.03 * side).addScaledVector(down, along)
      const tip = (side: -1 | 1) => [[0.058, 0], [0.0555, 0.0072], [0.05, 0.011]].map(([along, thick]): Ring => [prong(side, along), thick])
      const bow = samples(9, (i): Ring => [prong(-cos(PI * i / 8), -0.03 * sin(PI * i / 8)), 0.011])
      this.iron([...tip(-1), ...bow, ...tip(1).toReversed()], down.clone().cross(across), {stations: 8})
    })
  }

  /** the cast joint around a post */
  private collar(center: Vector3) {
    const shape = [[-0.041, 0], [-0.04, 0.033], [-0.022, 0.041], [0.022, 0.041], [0.04, 0.033], [0.041, 0]]
    this.iron(shape.map(([y, radius]) => [center.clone().add(v(0, y, 0)), radius]), v(1, 0, 0), {
      crease: 40,
      stations: 10,
    })
  }

  /** One end of the frame: a bent tube with a crossbar and four turned bars. */
  private end(end: -1 | 1, {crossbar, top}: {
    crossbar: number
    top: number
  }) {
    const {post} = frame
    const facing = v(1, 0, 0)
    const at = (y: number, z: number) => v(end * frame.reach, y, z)
    const bow = 0.17
    const bend = samples(5, i => {
      const angle = PI / 2 * i / 4
      return at(top - bow * (1 - sin(angle)), post - bow * (1 - cos(angle)))
    })
    const half = [at(0.13, post), ...bend]
    const line = [...half, ...half.toReversed().map(({y, z}) => at(y, -z))]
    this.iron(bar(line, 0.026), facing, {cuts: samples(line.length - 2, i => i + 2)})
    this.iron(bar([at(crossbar, -post), at(crossbar, post)], 0.019), facing, {stations: 8})
    for (let i = 0; i < 4; i++) {
      // a knop in the middle of every bar
      const knop = [[-0.003, 0], [0, 0.011], [0.45, 0.011], [0.475, 0.021], [0.5, 0.026], [0.525, 0.021], [0.55, 0.011], [1, 0.011], [1.003, 0]]
      this.iron(knop.map(([share, radius]) => [at(crossbar + (top - crossbar) * share, (i - 1.5) * 0.19), radius]), facing, {
        crease: 100,
        cuts: [2, 6],
        stations: 6,
      })
    }
    for (const side of [-1, 1]) {
      for (const y of [0.335, crossbar]) {
        this.collar(at(y, side * post))
      }
    }
  }

  /**
   * Round iron along a line that `facing` is perpendicular to, straight as from a lathe or bent like a tube. It starts and ends at a radius of 0.
   *
   * It has no sections but the given rings, which lie close together where it bends and far apart where it runs straight.
   */
  private iron(line: ReadonlyArray<Ring>, facing: Vector3, {crease, cuts, stations = 12}: {
    crease?: number
    cuts?: Array<number>
    stations?: number
  } = {}) {
    this.mesh.carving.loft(detail => {
      const rings = curve(line.map(([place, radius]) => [...place, radius]), detail, {crease}).map(([x, y, z, radius]): Ring => [v(x, y, z), radius])
      const step = (i: number) => rings[i + 1][0].clone().sub(rings[i][0]).normalize()
      return rings.map(([{x, y, z}, radius], i) => {
        if (radius === 0) {
          return [byBed(x, y, z)]
        }
        const side = facing.clone().cross(step(i - 1).add(step(i)).normalize())
        return circle(stations * detail, angle => {
          const spot = v(x, y, z).addScaledVector(facing, radius * cos(angle)).addScaledVector(side, radius * sin(angle))
          return byBed(spot.x, spot.y, spot.z)
        })
      })
    }, cuts)
  }

  /** It sags a little toward its middle, and a welt runs around both of its edges. */
  private mattress() {
    const {bottom, breadth, length, top} = mattress
    // height, inset
    const profile = [[bottom, 0.06], [bottom + 0.01, 0.024], [bottom + 0.026, 0.004], [bottom + 0.045, 0.006], [top - 0.05, 0.004], [top - 0.032, 0.002], [top - 0.012, 0.022], [top, 0.065]]
    this.mesh.carving.loft(detail => {
      const ring = (inset: number, y: number, sag = 0) => circle(32 * detail, angle => {
        const [c, s] = [cos(angle), sin(angle)]
        // A rectangle with round corners, with its stations closer at them.
        const x = sign(c) * abs(c) ** 0.28 * (length - inset)
        const z = sign(s) * abs(s) ** 0.28 * (breadth - inset)
        return byBed(x, y - sag * (1 - (x / length) ** 2) * (1 - (z / breadth) ** 2), z)
      })
      return [[byBed(0, bottom, 0)], ...curve(profile, detail).map(([y, inset]) => ring(inset, y)), ring(0.2, top, 0.018), [byBed(0, top - 0.018, 0)]]
    })
  }

  private pillow() {
    const center = v(-0.75, mattress.top + 0.064, 0)
    const [halfX, halfY, halfZ] = [0.235, 0.105, 0.36]
    const rise = 0.24
    this.mesh.carving.loft(detail => {
      const rows = 12 * detail
      return samples(rows + 1, i => {
        const level = -Math.PI / 2 + Math.PI * i / rows
        return circle(i % rows ? 28 * detail : 1, angle => {
          const [c, s] = [cos(angle), sin(angle)]
          const share = cos(level)
          // Its corners are drawn out to points and its sides drawn in between them.
          const corner = abs(sin(2 * angle)) ** 2.2
          const spread = share ** 0.62
          const x = sign(c) * abs(c) ** 0.62 * halfX * spread * (0.93 + 0.13 * corner)
          const z = sign(s) * abs(s) ** 0.62 * halfZ * spread * (0.94 + 0.12 * corner)
          // A corded seam runs around it.
          const seam = 0.008 * bell(level, 0.16)
          const full = sin(level) * (1 - 0.5 * corner * share ** 2)
          // The hollow of a head, a little to the side the slippers are on, with creases running into it.
          const [dx, dz] = [x + 0.01, z - 0.05]
          const near = Math.hypot(dx / 0.13, dz / 0.15)
          const hollow = i > rows / 2 ? 0.08 * Math.exp(-(near ** 2.6)) - 0.018 * bell(near - 1.25, 0.35) : 0
          const crease = i > rows / 2 ? this.creases(detail === 1, Math.atan2(dz, dx), near) : 0
          const y = full * halfY - hollow + crease
          const wide = 1 + seam / halfX
          return byBed(center.x + x * wide * cos(rise) - y * sin(rise) * 0.4, center.y + y - x * sin(rise) * 0.55 + 0.02 * max(0, -x / halfX), center.z + z * wide)
        })
      })
    }, [4, 8])
  }
}
