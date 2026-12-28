import type CarvedMesh from '../lib/CarvedMesh.ts'
import type Crane from './Crane.ts'
import type {Feather, Finish} from './feather.ts'
import type {Point} from './places.ts'
import type {Vector3} from 'three/webgpu'

import {lerp, smoothstep} from 'math'

import randomOf from '#src/lib/randomOf.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {between, circle, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import plume, {bent, cuts} from './feather.ts'
import {vector} from './places.ts'

const {cos, max, sin} = Math
/** shoulder, elbow, wrist and the tip of the hand */
const arm: ReadonlyArray<Point> = [[0, 2.6, 0.06], [-0.22, 2.56, 0.02], [-0.48, 2.6, -0.04], [-0.63, 2.86, -0.06], [-0.72, 3.16, -0.05], [-0.86, 3.38, -0.05], [-1.03, 3.57, -0.07]]
/** where the back of the wing faces at each of these points */
const dorsal: ReadonlyArray<Point> = [[-0.1, 0.55, -0.85], [-0.2, 0.45, -0.9], [-0.35, 0.3, -0.95], [-0.45, 0.2, -0.95], [-0.5, 0.15, -0.95], [-0.45, 0.1, -1], [-0.4, 0.1, -1]]
/** the tips of the flight feathers, from beside the body around the hand to its leading edge, each with the share of the arm it grows from */
const fan = [
  [0, -0.3, 1.78, -0.3, 0.2],
  [0.1, -0.58, 1.6, -0.2, 0.3],
  [0.2, -0.87, 1.62, -0.08, 0.41],
  [0.3, -1.12, 1.8, 0.02, 0.5],
  [0.4, -1.33, 2.09, 0.1, 0.58],
  [0.5, -1.46, 2.45, 0.14, 0.66],
  [0.58, -1.54, 2.84, 0.15, 0.74],
  [0.66, -1.575, 3.26, 0.13, 0.8],
  [0.74, -1.585, 3.7, 0.08, 0.85],
  [0.82, -1.575, 4.14, 0, 0.89],
  [0.9, -1.52, 4.57, -0.1, 0.93],
  [0.96, -1.42, 4.92, -0.19, 0.965],
  [1, -1.27, 5.1, -0.24, 0.99],
] as const
/** half the breadth and the thickness of the arm, by the share of the way along it */
const girths = [[0, 0.24, 0.19], [0.16, 0.2, 0.14], [0.34, 0.125, 0.08], [0.6, 0.1, 0.052], [0.8, 0.08, 0.042], [0.93, 0.05, 0.028], [1, 0, 0]]
/** the sections of the arm by their share of the way along it, closest around the elbow, where it bends the most */
const armRows = [0, 0.1, 0.19, 0.24, 0.275, 0.31, 0.345, 0.385, 0.44, 0.52, 0.6, 0.66, 0.71, 0.76, 0.82, 0.9, 1]
const secondaries = 14
const primaries = 10

/** The living wing. It spreads over the pillow, so a visitor looks up into its hollow from the entrance and onto its back from behind. */
export default class Wing extends CarvedSegment<CarvedMesh & {readonly crane: Crane}> {
  readonly line = Path.through(arm.map(vector), dorsal.map(vector))

  override apply() {
    this.arm()
    this.flights()
    this.coverts()
    this.scapulars()
  }

  /** what the down adds to the skin of the arm, by the share of the way along it and by the angle around it, nothing in realtime */
  protected down(_isSimple: boolean, _t: number, _angle: number) {
    return 0
  }

  /** how many times as many stations and rows as in realtime the arm has */
  protected fineness(detail: number) {
    return {
      around: detail,
      lengthwise: detail,
    }
  }

  /** what makes a feather finer than in realtime, by its length and by half its breadth */
  protected finish(_isSimple: boolean, _seed: number, _length: number, _breadth: number): Finish {
    return {}
  }

  private arm() {
    this.mesh.carving.loft(detail => {
      const {around, lengthwise} = this.fineness(detail)
      const count = (armRows.length - 1) * lengthwise
      return samples(count + 1, i => {
        const t = between(armRows, i / lengthwise)
        const {normal, point, side} = this.line.at(t)
        const [wide, thick] = interpolate(girths, t)
        return circle(i % count ? 10 * around : 1, angle => {
          const lift = i % count ? this.down(detail === 1, t, angle) : 0
          return point.clone().addScaledVector(side, (wide + lift) * cos(angle)).addScaledVector(normal, (thick + lift) * sin(angle))
        })
      })
    }, [3, 5, 7, 9, 13])
  }

  /** Rows of coverts on both faces. The first ones lie on the flight feathers, every further row on the one before. */
  private coverts() {
    const {carving} = this.mesh
    // the share of the flight feathers they cover, how many there are, how broad they are, how high above the arm’s middle they grow and between which shares of the arm they show, on its back and in its hollow
    const rows = [[0.55, 14, 0.09, 0.03, cuts.covert, [0, 1], [0.3, 1]], [0.35, 15, 0.078, 0.046, cuts.small, [0.34, 1], [0.35, 1]], [0.21, 16, 0.065, 0.058, cuts.scale, [0.4, 1], [0.5, 0.9]], [0.11, 12, 0.072, 0.05, cuts.scale, [0.4, 0.9], [0.6, 0.94]]] as const
    for (const face of [1, -1] as const) {
      for (const [row, [reach, count, breadth, off, steps, onBack, inHollow]] of rows.entries()) {
        const [first, last] = face > 0 ? onBack : inHollow
        const coverts = samples(count, i => {
          const seed = 200 + row * 40 + i + (face > 0 ? 0 : 500)
          const place = (i + 0.5 + 0.3 * (row % 2) + 0.2 * (randomOf(seed, 2) - 0.5)) / (count + 0.3)
          return {
            place,
            seed,
            ...this.ray(0.97 * place),
          }
        }).filter(({share}) => share >= first && share <= last)
        for (let from = 0; from < coverts.length; from += 4) {
          carving.unite(() => {
            for (const {back, place, root, seed, share, tip} of coverts.slice(from, from + 4)) {
              const [wide] = interpolate(girths, share)
              const hand = smoothstep(0.55, 1, place)
              const start = root.clone().addScaledVector(back, face * off * 0.5 * (1 - 0.4 * hand)).addScaledVector(tip.clone().sub(root).normalize(), -Math.min(0.07 - 0.012 * row, 0.55 * wide))
              const end = root.clone().lerp(tip, reach * (1 + 0.16 * (randomOf(seed) - 0.5)) * lerp(1, 0.72, hand)).addScaledVector(back, face * (0.047 + 0.005 * row))
              this.feather(start, end, back.clone().multiplyScalar(face), seed, steps, {
                breadth: lerp(breadth, 0.6 * breadth, hand),
                camber: 0.2,
                isLying: true,
                stout: 0.012,
              })
            }
          })
        }
      }
    }
  }

  /** a feather that grows from the arm to a tip, bending toward the back of the wing at its end */
  private feather(root: Vector3, tip: Vector3, back: Vector3, seed: number, detailed: ReadonlyArray<number>, shape: Pick<Feather, 'breadth' | 'camber' | 'isLying' | 'skew' | 'slot' | 'stout'>) {
    const length = root.distanceTo(tip)
    // The hollow of the wing holds the air, and the tips yield to it.
    const bow = back.clone().multiplyScalar(0.055 * length)
    const lifted = tip.clone().addScaledVector(back, 0.03 * (randomOf(seed, 3) - 0.5)).lerp(root, 0.05 * randomOf(seed, 4))
    const line = bent(root, lifted, bow)
    const {carving} = this.mesh
    carving.loft(detail => plume(detail, detailed, {
      ...shape,
      facing: () => back.clone(),
      life: 1,
      shaft: line,
    }, this.finish(detail === 1, seed, length, shape.breadth)), detailed.length > 6 ? [4] : [], false, 60, {twofold: !shape.isLying})
  }

  private flights() {
    const count = secondaries + primaries
    for (let i = 0; i < count; i++) {
      const isPrimary = i >= secondaries
      const place = isPrimary ? lerp(0.6, 1, (i - secondaries) / (primaries - 1)) : lerp(0, 0.555, i / (secondaries - 1))
      const {back, root, tip} = this.ray(place)
      // Each lies on the next one, like shingles, and turns a little out of the plane.
      const lapped = root.clone().addScaledVector(back, 0.012 * (i % 2 ? 1 : -1))
      const outer = smoothstep(0.6, 0.85, place)
      this.feather(lapped, tip, back.clone().addScaledVector(this.line.at(0.9).tangent, 0.3), i, cuts.flight, {
        breadth: lerp(0.112, 0.085, outer),
        skew: 0.38 * outer,
        slot: outer,
        stout: max(0.012, 0.016 - 0.004 * outer),
      })
    }
  }

  /** the line of the flight feather at a place of the fan */
  private ray(place: number) {
    const [x, y, z, share] = interpolate(fan, place)
    const {normal, point} = this.line.at(share)
    return {
      back: normal,
      root: point,
      share,
      tip: v(x, y, z),
    }
  }

  /** The feathers that cover the joint, where the wing comes out of the plumage of the body. */
  private scapulars() {
    for (const [face, from] of [[1, 0], [1, 4], [-1, 0], [-1, 4]] as const) {
      this.mesh.carving.unite(() => {
        for (let i = from; i < from + 4; i++) {
          const t = 0.03 + 0.039 * i
          const {normal, point} = this.line.at(t)
          const [wide, thick] = interpolate(girths, t)
          const {tip} = this.ray(0.01 + 0.033 * i)
          // They start high on the shoulder, in two rows.
          const [forth, height] = i % 2 ? [0.8, 0.6] : [0.35, 0.94]
          const root = point.clone().addScaledVector(tip.clone().sub(point).normalize(), -forth * wide).addScaledVector(normal, face * (thick * height - 0.01))
          const end = root.clone().lerp(tip, 0.52 - 0.02 * i).addScaledVector(normal, face * (0.55 * thick + 0.03))
          this.feather(root, end, normal.clone().multiplyScalar(face), 160 + i + face, cuts.covert, {
            breadth: 0.062,
            camber: 0.35,
            isLying: true,
            stout: 0.013,
          })
        }
      })
    }
  }
}
