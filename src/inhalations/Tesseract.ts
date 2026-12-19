import type {Node} from 'three/webgpu'

import {cos, float, mix, sin, smoothstep, step, uv, varying, vec3, vec4} from 'three/tsl'

import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'

/** the corners of a hypercube, and its edges, each between two corners that differ in one coordinate */
const corners = Array.from({length: 16}, (_, index) => [0, 1, 2, 3].map(bit => (index >> bit & 1) * 2 - 1))
const edges = corners.flatMap((corner, index) => [0, 1, 2, 3].filter(bit => !(index >> bit & 1)).map(bit => [corner, corners[index | 1 << bit]] as const))
/** how far from the hypercube the eye looks at it in the fourth dimension */
const eye4 = 2.6
/** two nested hypercubes, the inner one smaller and turning the other way */
const nested = [[0.46, 1], [0.25, -1.4]] as const

/** Two nested hypercubes of light unfold around the ember, turning through the fourth dimension ever faster, and fold into it. */
export default class Tesseract extends Inhalation {
  constructor() {
    super('tesseract', nested.length * (edges.length + corners.length))
    const {age, material, rim, tint} = this
    const perCube = edges.length + corners.length
    const ends = (index: number) => {
      const local = index % perCube
      return local < edges.length ? edges[local] : [corners[local - edges.length], corners[local - edges.length]] as const
    }
    const from = this.seeds('cornerFrom', index => ends(index)[0] as [number, number, number, number])
    const to = this.seeds('cornerTo', index => ends(index)[1] as [number, number, number, number])
    const part = this.seeds('cube', index => [Number(index % perCube >= edges.length), Math.floor(index / perCube), 0, 0])
    const isCorner = part.x
    const inner = part.y
    const size = mix(float(nested[0][0]), nested[1][0], inner)
    const sense = mix(float(nested[0][1]), nested[1][1], inner)
    // It unfolds out of the ember, turns ever faster through the fourth dimension and folds back in.
    const unfold = smoothstep(0, 0.16, age).mul(float(1).sub(smoothstep(0.6, 0.98, age)).pow(1.5))
    const spin = age.mul(1.4).add(age.mul(age).mul(age).mul(9)).mul(sense)
    const roll3 = age.mul(0.7).add(0.4)
    /** A corner turned in the planes of x and w, of z and w and of y and z, then seen in perspective from the fourth dimension. */
    const project = (corner: Node<'vec4'>) => {
      const [c, s] = [cos(spin), sin(spin)]
      const xw = vec4(corner.x.mul(c).sub(corner.w.mul(s)), corner.y, corner.z, corner.x.mul(s).add(corner.w.mul(c)))
      const [c2, s2] = [cos(spin.mul(0.6)), sin(spin.mul(0.6))]
      const zw = vec4(xw.x, xw.y, xw.z.mul(c2).sub(xw.w.mul(s2)), xw.z.mul(s2).add(xw.w.mul(c2)))
      const [c3, s3] = [cos(roll3), sin(roll3)]
      const yz = vec3(zw.x, zw.y.mul(c3).sub(zw.z.mul(s3)), zw.y.mul(s3).add(zw.z.mul(c3)))
      const near = float(eye4).div(float(eye4).sub(zw.w))
      const seen = yz.mul(near).mul(size).mul(unfold)
      return {
        point: this.at(seen.x, seen.y, seen.z),
        near,
      }
    }
    const a = project(from)
    const b = project(to)
    const edge = this.segment(a.point, b.point, float(0.05).mul(size.div(0.46)))
    const corner = this.sprite(a.point, a.near.mul(0.09).mul(size.div(0.46)).mul(unfold))
    material.positionNode = mix(edge, corner, isCorner)
    const p = uv().sub(0.5).mul(2)
    // The nearer in the fourth dimension, the brighter.
    const near = varying(mix(a.near, b.near, uv().x))
    const color = mix(rim, tint, inner)
    const line = color.mul(bell(p.y, 0.22).mul(1.8).add(bell(p.y, 0.6).mul(0.3))).add(vec3(1).mul(bell(p.y, 0.08).mul(0.8)))
    const dot = mix(color, vec3(1.4), 0.6).mul(bell(p.length(), 0.25).mul(2.5).add(bell(p.length(), 0.6).mul(0.3)))
    const flash = smoothstep(0.85, 1, age).mul(2).add(1)
    material.colorNode = mix(line, dot, isCorner).mul(near.pow(1.5)).mul(flash).mul(step(0.001, unfold))
  }
}
