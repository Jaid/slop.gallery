import type {SectionPoint} from './FrameProfile.ts'

import {clamp} from 'math'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {creased} from './bodies.ts'
import {frameShapeAttribute} from './frameGeometry.ts'

/** a point of a section that changes on its way round: how far out, how far forward and how hollow the surface is there */
export type LoopPoint = readonly [...SectionPoint, cavity?: number]

export type LoopOptions = {
  /** how far two faces may turn from each other and still be shaded as one surface, in radians */
  crease?: number
  /** the most pieces a side is cut into, and how long each is otherwise, in meters */
  most?: number
  piece?: number
}

const members = [[[0, 1], [1, 0]], [[1, 0], [0, -1]], [[0, -1], [-1, 0]], [[-1, 0], [0, 1]]] as const
/** Waves that close on themselves once round: a sum of sines of the place `t`, which runs from 0 to 4 clockwise from the top left corner, about ±1. */
export const winding = (t: number, seed: number, coarse = 3) => (0.55 * Math.sin((t * coarse / 4 + seed * 0.37) * Math.PI * 2) + 0.3 * Math.sin((t * (coarse * 2 + 1) / 4 + seed * 0.71) * Math.PI * 2) + 0.24 * Math.sin((t * (coarse * 4 + 3) / 4 + seed * 0.13) * Math.PI * 2)) / 0.85

/**
 * A moulding whose section is never the same twice: `section` gives its points, from the picture outward, for a place `t` on the way round, which runs from 0 to 4 clockwise from the top left corner, a whole number at every corner. The sides meet in miters as those of a plain moulding do. It counts as the members of the frame, but closes nothing: a plain moulding behind it has to be its back.
 */
export function loopSweep(halfWidth: number, halfHeight: number, section: (t: number, member: number, share: number) => ReadonlyArray<LoopPoint>, {crease = 0.9, most = 24, piece = 0.06}: LoopOptions = {}) {
  const position: Array<number> = []
  const uv: Array<number> = []
  const shape: Array<number> = []
  for (const [member, [[ox, oy], [rx, ry]]] of members.entries()) {
    const half = member % 2 ? halfHeight : halfWidth
    const away = member % 2 ? halfWidth : halfHeight
    const pieces = clamp(Math.ceil(2 * (half + 0.05) / piece), 3, most)
    const rows = Array.from({length: pieces + 1}, (_, station) => {
      const share = station / pieces
      const points = section((member + share) % 4, member, share)
      let run = 0
      return points.map(([r, z, cavity = 0], i) => {
        if (i) {
          run += Math.hypot(r - points[i - 1][0], z - points[i - 1][1])
        }
        const along = (share * 2 - 1) * (half + r)
        return [ox * (away + r) + rx * along, oy * (away + r) + ry * along, z, along, run, r, cavity] as const
      })
    })
    const corner = (station: number, point: number) => {
      const [px, py, pz, along, run, r, cavity] = rows[station][point]
      position.push(px, py, pz)
      uv.push(along, run)
      shape.push(member, r, cavity, half)
    }
    for (let station = 0; station < pieces; station++) {
      for (let point = 0; point < rows[0].length - 1; point++) {
        for (const [ds, dp] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
          corner(station + ds, point + dp)
        }
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(new Float32Array(position.length), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute(frameShapeAttribute, new Float32BufferAttribute(shape, 4))
  return creased(geometry, crease)
}
