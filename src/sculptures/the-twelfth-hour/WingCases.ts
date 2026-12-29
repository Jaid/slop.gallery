import type {Side} from './shapes.ts'

import {lerp, smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {curve, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {sides} from './shapes.ts'

const {abs, cos, floor, PI, sin, sqrt} = Math
/** The ridge in the middle of a case, by the share of the way from its hinge to its tip: a place on it, half the breadth of the case and how high it arches. */
const ridge = [
  [0, 0.097, 2.524, 0.443, 0, 0],
  [0.067, 0.232, 2.504, 0.585, 0.161, 0.096],
  [0.194, 0.413, 2.41, 0.773, 0.252, 0.154],
  [0.368, 0.639, 2.252, 0.976, 0.327, 0.183],
  [0.605, 0.851, 2.013, 1.152, 0.312, 0.167],
  [0.83, 0.991, 1.754, 1.271, 0.192, 0.105],
  [0.926, 1.038, 1.619, 1.319, 0.111, 0.049],
  [0.981, 1.066, 1.548, 1.357, 0.041, 0.007],
  [1, 1.074, 1.526, 1.371, 0, 0],
]
/** how many flutes run down the outside, and how far from the ridge the last ones end, in shares of half the breadth */
export const flutes = 6
export const field = 0.862

/** The two hard cases that have just sprung open. */
export default class WingCases extends CarvedSegment {
  override apply() {
    for (const side of sides) {
      this.wingCase(side)
    }
  }

  /** how far a barb stands out */
  protected barbs(_isSimple: boolean, _step: number, _across: number, _face: number) {
    return 0
  }

  /** how far a place on a section lies ahead of its middle, as a share of the way to the tip */
  protected lead(_isSimple: boolean, _step: number, _across: number, _face: number) {
    return 0
  }

  /** the sections, by the share of the way from the hinge to the tip */
  protected steps(detail: number) {
    return samples(16 * detail + 1, i => i / (16 * detail))
  }

  /** The outline of a section: how far across it is, on which side of the sheet, from 1 on the outside to -1 on the inside, and how far it stands out. */
  private profile(detail: number) {
    const outside = samples(flutes * 3 * detail + 1, i => {
      const u = i / (flutes * 3 * detail)
      const place = u * flutes
      const crest = 1 - abs(2 * (place - floor(place)) - 1) ** 2
      return [-field + 2 * field * u, 1, 0.049 * (crest ** 0.62 - 0.64)]
    })
    const rim = curve([[field, 1, -0.031], [0.94, 1, 0.019], [1, 0.3, 0.021], [0.992, -0.38, 0.021], [0.883, -0.972, 0]], detail)
    const inside = samples(8 * detail - 1, i => {
      // Without any more detail, every station lies on the crest or on the bottom of a wave.
      const share = 1 - 2 * (i + 1) / (8 * detail)
      return [0.883 * share, -1, 0.016 * cos(4 * PI * share)]
    })
    return [...outside, ...rim.slice(1), ...inside, ...rim.toReversed().slice(0, -1).map(([across, face, out]) => [-across, face, out])]
  }

  /** the ridge at a share of the way, with the directions across the case and out of it */
  private section(side: Side, step: number) {
    const t = step + 0.057 * step * sin(PI * step)
    const [x, y, z, half, camber] = interpolate(ridge, t)
    const roll = 0.68 - 0.94 * t
    const twist = 1.14 - 0.49 * t
    return {
      aside: v(side * cos(twist) * cos(roll), sin(twist) * cos(roll), -sin(roll)),
      camber,
      // They don’t mirror each other: one has opened a little wider.
      center: v(side * x - 0.069 * (1 - t), y + side * (0.072 * t - 0.034 * sin(PI * t)), z),
      half,
      outward: v(side * cos(twist) * sin(roll), sin(twist) * sin(roll), cos(roll)),
      t,
    }
  }

  private wingCase(side: Side) {
    this.mesh.carving.loft(detail => {
      const isSimple = detail === 1
      const profile = this.profile(detail)
      return this.steps(detail).map(step => {
        if (step === 0 || step === 1) {
          return [this.section(side, step).center]
        }
        return profile.map(([across, face, out]) => {
          const {aside, camber, center, half, outward, t} = this.section(side, step + this.lead(isSimple, step, across, face))
          const strength = smoothstep(0, 0.312, half) ** 0.51
          const cap = smoothstep(0.83, 0.994, t)
          const sweep = across + 0.224 * (1 - across ** 2) * sin(4 * t + 0.347)
          const dome = camber * (1 - sweep * sweep) * (1 + sweep * 0.24)
          // The flutes die away before the end, so its last section is an oval instead of a rosette of sharp points.
          const thick = lerp(0.061 * face * (1 - 0.344 * sweep ** 2) + out, 0.082 * face * sqrt(1 - 0.967 * sweep * sweep), cap)
          return center.addScaledVector(aside, half * sweep).addScaledVector(outward, dome + strength * (thick + this.barbs(isSimple, step, across, face)))
        })
      })
    }, [4, 9, 13], false, 61)
  }
}
