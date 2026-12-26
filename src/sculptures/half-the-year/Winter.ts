import type {Point} from './Portrait.ts'

import {smoothstep} from 'math'

import Cage from '../lib/Cage.ts'
import {circle, curve, samples} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import Portrait, {bell, sides} from './Portrait.ts'

const {abs, cos, max, sign, sin} = Math
// From the metopic suture around one orbit to the tip of the nose, then up the bridge. Depth here is toward the back of the work.
const mask: Array<Point> = [
  [0, 0.36, 1.085],
  [0.2, 0.38, 1.1],
  [0.38, 0.39, 1.07],
  [0.55, 0.35, 0.98],
  [0.69, 0.28, 0.81],
  [0.8, 0.31, 0.56],
  [0.66, 0.07, 0.47],
  [0.72, -0.13, 0.55],
  [0.87, -0.3, 0.65],
  [0.775, -0.45, 0.86],
  [0.6, -0.515, 0.985],
  [0.4, -0.44, 1.035],
  [0.255, -0.35, 1.115],
  [0.125, -0.2, 1.215],
  [0, -0.06, 1.335],
  [0, 0.1, 1.19],
]
const rim: Array<Point> = [
  [0.148, 0.14, 1.16],
  [0.185, 0.24, 1.165],
  [0.32, 0.272, 1.14],
  [0.475, 0.262, 1.07],
  [0.59, 0.2, 0.975],
  [0.618, 0.08, 0.92],
  [0.622, -0.05, 0.885],
  [0.608, -0.17, 0.91],
  [0.57, -0.265, 0.955],
  [0.46, -0.305, 1.015],
  [0.345, -0.275, 1.055],
  [0.245, -0.21, 1.085],
  [0.19, -0.145, 1.11],
  [0.155, -0.075, 1.125],
  [0.14, -0.005, 1.135],
  [0.142, 0.06, 1.145],
]
// Over the cheekbone, down into the canine fossa and back out over the dental arch. The last rows span the middle, closing under the nasal spine.
const maxilla: Array<Array<Point>> = [
  [[0.165, -0.34, 1.2], [0.268, -0.44, 1.13], [0.39, -0.525, 1.015], [0.525, -0.545, 0.85], [0.635, -0.455, 0.7], [0.67, -0.35, 0.5]],
  [[0.178, -0.46, 1.205], [0.262, -0.52, 1.165], [0.365, -0.59, 1.07], [0.44, -0.63, 0.905], [0.47, -0.59, 0.7], [0.56, -0.43, 0.43]],
  [[0.105, -0.56, 1.235], [0.225, -0.595, 1.2], [0.348, -0.64, 1.11], [0.418, -0.65, 0.92], [0.424, -0.615, 0.67], [0.44, -0.51, 0.39]],
  [[0, -0.48, 1.31], [0.188, -0.655, 1.205], [0.342, -0.68, 1.135], [0.425, -0.67, 0.94], [0.424, -0.64, 0.67], [0.397, -0.53, 0.409]],
  [[0, -0.735, 1.262], [0.201, -0.751, 1.245], [0.342, -0.749, 1.165], [0.432, -0.727, 0.955], [0.445, -0.71, 0.684], [0.332, -0.59, 0.409]],
  [[0, -0.774, 1.198], [0.142, -0.764, 1.161], [0.245, -0.752, 1.092], [0.309, -0.731, 0.91], [0.301, -0.695, 0.647], [0.253, -0.615, 0.361]],
]
// Across the top of the head, behind the forehead. Half of each parallel from front to back.
const vault: Array<Array<Point>> = [
  [[0, 0.631, 1.041], [0.236, 0.632, 1.055], [0.442, 0.638, 0.984], [0.609, 0.626, 0.857], [0.759, 0.615, 0.661], [0.808, 0.588, 0.433], [0.78, 0.603, 0.105], [0.51, 0.68, -0.202], [0, 0.731, -0.32]],
  [[0, 0.943, 0.927], [0.209, 0.948, 0.933], [0.391, 0.944, 0.854], [0.544, 0.929, 0.699], [0.655, 0.906, 0.53], [0.69, 0.887, 0.343], [0.647, 0.873, 0.082], [0.431, 0.93, -0.123], [0, 0.947, -0.226]],
  [[0, 1.18, 0.66], [0.121, 1.18, 0.647], [0.25, 1.17, 0.599], [0.377, 1.156, 0.521], [0.437, 1.143, 0.395], [0.455, 1.124, 0.269], [0.424, 1.113, 0.095], [0.273, 1.132, -0.048], [0, 1.134, -0.092]],
]

/** A skull with hollow orbits and a deeply undercut nasal aperture, modeled as one branching subdivision surface. */
export default class Winter extends Portrait {
  override apply() {
    this.skull()
    this.mandible()
  }

  mandible() {
    // How far along it, how far to the side and to the front, its upper and lower edge and half its breadth. The two high rami carry the jaw back to the temples.
    const jaw = [
      [0, 0, 1.128, -0.95, -1.27, 0.07],
      [0.17, 0.167, 1.105, -0.95, -1.264, 0.072],
      [0.29, 0.268, 1.044, -0.95, -1.232, 0.07],
      [0.43, 0.35, 0.945, -0.944, -1.194, 0.066],
      [0.57, 0.416, 0.81, -0.926, -1.166, 0.066],
      [0.659, 0.48, 0.69, -0.892, -1.15, 0.066],
      [0.73, 0.545, 0.585, -0.71, -1.128, 0.058],
      [0.812, 0.6, 0.48, -0.36, -1.1, 0.05],
      [0.89, 0.625, 0.37, -0.192, -0.98, 0.05],
      [0.962, 0.586, 0.269, -0.163, -0.82, 0.055],
      [1, 0.506, 0.183, -0.515, -0.515, 0],
    ]
    // Around the ridge that holds the teeth, down the outside, under the thick lower edge and up the inside.
    const face = [[-0.5, 0.04], [0.42, 0], [0.8, 0.11], [0.84, 0.33], [0.88, 0.58], [1.02, 0.8], [0.72, 0.965], [-0.1, 1], [-0.8, 0.88], [-0.84, 0.4]]
    this.mesh.carving.loft(detail => {
      const profile = curve(face, detail, {closed: true})
      return samples(40 * detail + 1, i => {
        const t = i / (20 * detail) - 1
        const [x, d, top, base, breadth] = interpolate(jaw, abs(t))
        const angle = sign(t) * interpolate([[0, 0], [0.29, 0.72], [0.557, 1.21], [0.911, 1.54], [1, 1.38]], abs(t))[0]
        if (abs(t) === 1) {
          return [this.winter(sign(t) * x, base, -d)]
        }
        return profile.map(([reach, drop]) => {
          const outside = max(0, reach)
          // The chin stands out as a triangle, broader toward its two corners below, with a hollow under the front teeth.
          const chin = 0.062 * bell(x, 0.05 + 0.13 * drop) * bell(drop - 0.84, 0.25)
            + 0.016 * bell(x - 0.125, 0.05) * bell(drop - 0.93, 0.14)
            - 0.024 * bell(x, 0.27) * bell(drop - 0.36, 0.19)
          // The muscles leave the outside of the ramus slightly hollow.
          const hollow = 0.014 * smoothstep(0.7, 0.8, abs(t)) * bell(drop - 0.5, 0.25)
          const out = breadth * reach + outside * (chin - hollow + this.roots(detail === 1, x, d) * bell(drop - 0.14, 0.17))
          return this.winter(sign(t) * x + out * sin(angle), top + drop * (base - top), -d - out * cos(angle))
        })
      })
    }, [4, 9, 13, 17, 23, 27, 31, 36])
  }

  /** how far the root of a tooth bulges the jaw there */
  protected roots(_simple: boolean, _x: number, _d: number) {
    return 0
  }

  skull() {
    const cage = new Cage
    const midline = new Map<string, number>
    const cap = cage.vertex(this.winter(0, 1.282, -0.268))
    const palate = cage.vertex(this.winter(0, -0.585, -0.728))
    for (const side of sides) {
      const vertex = ([x, y, d]: Point) => {
        const add = () => cage.vertex(this.winter(x * side, y, -d))
        return x ? add() : midline.getOrInsertComputed(`${y}/${d}`, add)
      }
      const face = (loop: Array<number>, zone: string) => cage.face(side > 0 ? loop : loop.toReversed(), zone)
      const join = (a: Array<number>, b: Array<number>, zone: string) => {
        for (let i = 1; i < a.length; i++) {
          face([a[i - 1], a[i], b[i], b[i - 1]], zone)
        }
      }
      const border = mask.map(vertex)
      const rear = (start: Array<number>, y: number, x: number, d: number) => [
        ...start,
        vertex([x, y, d]),
        vertex([0.6 * x, y, d - 0.207]),
        vertex([0, y, d - 0.357]),
      ]
      const brow = rear(border.slice(0, 6), 0.368, 0.808, 0.104)
      let parallel = brow
      for (const line of vault) {
        const row = line.map(vertex)
        join(row, parallel, 'vault')
        parallel = row
      }
      for (let i = 1; i < parallel.length; i++) {
        face([parallel[i], parallel[i - 1], cap], 'vault')
      }
      let temple = brow.slice(5)
      for (const [k, h, x, d] of [[6, 0.07, 0.777, 0.044], [7, -0.115, 0.769, 0.018], [8, -0.258, 0.734, 0.012]]) {
        const next = rear([border[k]], h, x, d)
        // The back of the head closes around the core, which bears the stone in the middle. Otherwise, all of it would weigh on the vault.
        join(temple.slice(0, 2), next.slice(0, 2), `temple${side}`)
        join(temple.slice(1), next.slice(1), 'core')
        temple = next
      }
      // The way from the border to the rim is straight, but for a soft bulge at the brow, so there is no groove around it. The socket recedes toward the bridge.
      const rings: Array<Array<Point>> = [0.42, 0.14].map(share => rim.map(([x, y, d], i) => {
        const [u, v, w] = mask[i]
        return [x + share * (u - x), y + share * (v - y), d + share * (w - d) + 0.03 * smoothstep(0.05, 0.2, y)]
      }))
      for (const [scale, depth] of [[1.01, 0.008], [0.96, -0.036], [0.99, -0.24], [0.97, -0.5]]) {
        rings.push(rim.map(([x, y, d]) => [
          0.359 + scale * (x - 0.359) - 0.033 * smoothstep(0.11, 0.38, -depth),
          -0.018 + scale * (y + 0.018) + depth * 0.097,
          d + depth,
        ]))
      }
      // Every panel of a hollow is a zone of its own, as a single collider would close it.
      let last = border
      for (const ring of rings) {
        const row = ring.map(vertex)
        for (let i = 0; i < last.length; i++) {
          const j = (i + 1) % last.length
          face([last[i], last[j], row[j], row[i]], `orbit${side}/${i}`)
        }
        last = row
      }
      const apex = vertex([0.29, -0.082, 0.31])
      for (let i = 0; i < last.length; i += 2) {
        face([last[i], last[i + 1], last[(i + 2) % last.length], apex], `fundus${side}/${i}`)
      }
      const snout = [mask[14], mask[13], ...maxilla.slice(0, 4).map(line => line[0])]
      const nose = [border[14], border[13]]
      let mouth = [...border.slice(8, 14).toReversed(), ...temple.slice(1)]
      for (const [i, line] of maxilla.entries()) {
        const row = rear(line.map(vertex), -0.37 - i * 0.041, 0.634 - i * 0.087, 0.035 + i * 0.03)
        if (i < 4) {
          nose.push(row[0])
        }
        join(mouth.slice(0, 3), row.slice(0, 3), `canine${side}/${Math.min(i, 3)}`)
        join(mouth.slice(2), row.slice(2), `malar${side}`)
        mouth = row
      }
      for (let i = 1; i < mouth.length; i++) {
        face([mouth[i - 1], mouth[i], palate], `palate${side}`)
      }
      const inlay = snout.map(([x, y, d]) => vertex([0.87 * x, -0.33 + 0.92 * (y + 0.33), d - 0.022]))
      const cavity = snout.map(([x, y]) => vertex([1.25 * x, -0.33 + 1.08 * (y + 0.33), 0.717]))
      const inside = vertex([0, -0.34, 0.53])
      for (let i = 1; i < nose.length; i++) {
        const [edge, wall, end] = [nose, inlay, cavity].map(line => line.slice(i - 1, i + 1))
        join(edge, wall, `nose${side}/${i}`)
        join(wall, end, `nose${side}/${i}`)
        face([...end, inside], `sinus${side}/${i}`)
      }
    }
    cage.carve(this.mesh.carving, {crease: 130})
    // The thin bony septum behind the aperture.
    this.mesh.carving.loft(detail => curve([
      [-0.605, 0, 0],
      [-0.523, 0.024, 0.193],
      [-0.46, 0.014, 0.155],
      [-0.25, 0.012, 0.125],
      [-0.183, 0.022, 0.154],
      [-0.09, 0, 0],
    ], detail).map(([y, w, reach]) => circle(w ? 6 * detail : 1, angle => this.winter(w * cos(angle), y, -0.94 - reach * sin(angle)))), [3])
  }
}
