import {smoothstep} from 'math'

import {circle, curve} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import Portrait, {sides} from './Portrait.ts'

const {abs, cos, hypot, sign, sin} = Math

type Kind = 'canine' | 'incisor' | 'molar'
type Tooth = {
  crown: number
  /** the middle of the tooth: how far to the side and out toward the front */
  d: number
  dAlong: number
  half: number
  kind: Kind
  thick: number
  x: number
  /** the way along the arch toward the back */
  xAlong: number
}
/** a jaw: the arch its teeth stand on, by the length along it, and each tooth of one side from the middle to the back, half as wide and thick as it is and how high its crown stands out of the bone */
type Row = {
  arch: Array<[length: number, x: number, d: number]>
  teeth: Array<[kind: Kind, half: number, thick: number, crown: number]>
}
const upper: Row = {
  arch: [[0, 0, 1.19], [0.1, 0.1, 1.182], [0.193, 0.19, 1.156], [0.29, 0.27, 1.101], [0.384, 0.32, 1.021], [0.488, 0.35, 0.921], [0.589, 0.36, 0.821], [0.689, 0.355, 0.721], [0.79, 0.34, 0.621]],
  teeth: [
    ['incisor', 0.054, 0.042, 0.142],
    ['incisor', 0.043, 0.037, 0.128],
    ['canine', 0.05, 0.047, 0.154],
    ['molar', 0.046, 0.051, 0.13],
    ['molar', 0.045, 0.053, 0.128],
    ['molar', 0.065, 0.06, 0.13],
    ['molar', 0.06, 0.057, 0.142],
  ],
}
const lower: Row = {
  arch: [[0, 0, 1.152], [0.1, 0.1, 1.143], [0.184, 0.18, 1.116], [0.277, 0.255, 1.061], [0.367, 0.305, 0.986], [0.467, 0.335, 0.891], [0.567, 0.35, 0.791], [0.667, 0.352, 0.691], [0.76, 0.35, 0.599]],
  teeth: [
    ['incisor', 0.036, 0.035, 0.098],
    ['incisor', 0.041, 0.037, 0.098],
    ['canine', 0.046, 0.044, 0.11],
    ['molar', 0.046, 0.046, 0.1],
    ['molar', 0.048, 0.049, 0.1],
    ['molar', 0.068, 0.056, 0.1],
    ['molar', 0.064, 0.055, 0.1],
  ],
}
// From the biting edge over the belly and the neck, where the bone begins, down into the root. Shares of the crown’s height, of its width and of its thickness.
const forms = {
  canine: [[0, 0, 0], [0.07, 0.56, 0.46], [0.3, 0.98, 0.8], [0.7, 0.93, 1], [1.06, 0.74, 0.86], [1.5, 0, 0]],
  incisor: [[0.02, 0, 0], [0, 0.93, 0.27], [0.3, 1, 0.58], [0.72, 0.88, 0.96], [1.06, 0.74, 0.86], [1.5, 0, 0]],
  molar: [[0.13, 0, 0], [0.03, 0.72, 0.68], [0.24, 0.99, 0.97], [0.68, 0.95, 1], [1.06, 0.82, 0.84], [1.5, 0, 0]],
} satisfies Record<Kind, Array<Array<number>>>

/** the teeth on one side of a jaw, each in its place on the arch */
export const rowOf = ({arch, teeth}: Row) => {
  let length = 0
  return teeth.map(([kind, half, thick, crown]): Tooth => {
    const [x, d] = interpolate(arch, length + half)
    const [xFar, dFar] = interpolate(arch, length + 2 * half)
    const reach = hypot(xFar - x, dFar - d)
    length += 2 * half
    return {
      crown,
      d,
      dAlong: (dFar - d) / reach,
      half,
      kind,
      thick,
      x,
      xAlong: (xFar - x) / reach,
    }
  })
}
export const lowerTeeth = () => rowOf(lower)

/** Two rows of teeth that bite a little open. Each grows out of the bone at its neck. */
export default class Teeth extends Portrait {
  override apply() {
    for (const side of sides) {
      this.row(rowOf(upper), side, -1)
      this.row(lowerTeeth(), side, 1)
    }
  }

  private row(teeth: Array<Tooth>, side: number, up: -1 | 1) {
    const {carving} = this.mesh
    // Something thrown feels the front teeth and the back ones, not the gaps between them.
    for (const [from, to] of [[0, 3], [3, teeth.length]]) {
      carving.unite(() => {
        for (const [k, tooth] of teeth.slice(from, to).entries()) {
          this.tooth(tooth, side, up, from + k)
        }
      })
    }
  }

  private tooth({crown, d, dAlong, half, kind, thick, x, xAlong}: Tooth, side: number, up: -1 | 1, index: number) {
    // Toward the back, the bite rises. No two teeth are worn alike.
    const edge = (up < 0 ? -0.872 : -0.85) + 0.055 * smoothstep(0.95, 0.6, d) + 0.004 * sin(index * 5 + side * 2)
    const turn = 0.05 * sin(index * 4.1 + side + up)
    this.mesh.carving.loft(detail => curve(forms[kind], detail, {crease: 78}).map(([h, wide, deep]) => circle(wide ? 8 * detail : 1, angle => {
      const square = (u: number) => sign(u) * abs(u) ** (kind === 'molar' ? 0.6 : 0.72)
      const along = square(cos(angle)) * half * wide
      const out = square(sin(angle)) * thick * deep + turn * along
      // Four cusps on the back teeth, a slight wave in the edge of the front ones.
      const cusp = kind === 'molar' ? -0.055 * cos(4 * angle) * (1 - smoothstep(0, 0.3, h)) : 0
      // The front teeth lean out a little.
      const lean = 0.14 * crown * (0.5 - h) * smoothstep(0.85, 1.12, d)
      return this.winter(side * (x + along * xAlong - (out + lean) * dAlong), edge - up * crown * (h - cusp), -(d + along * dAlong + (out + lean) * xAlong))
    })))
  }
}
