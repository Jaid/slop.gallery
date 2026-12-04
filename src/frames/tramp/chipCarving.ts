import {BufferAttribute, BufferGeometry} from 'three/webgpu'

import {frameBack, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {frameShapeAttribute, joinFrame, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {triangles} from '../lib/ornaments.ts'

export const imageDepth = -0.089
const layers = [0, 1, 2, 3].map(i => ({
  from: i ? i * 0.012 : -0.005,
  to: 0.106 - i * 0.012,
  z: -0.083 + i * 0.012,
  wood: i % 2, // walnut, pine
}))
/** The two knife cuts meet this far down the riser and in from its edge on the ledge. Even the thinnest layer keeps a lip under them. */
const depth = 0.005
const inset = 0.007
const cut = 2 // construction group: the bevels which the chipped edges replace
/** The uncut flats of the four-tier pyramid, with a bevel reserving each chip-carved strip. Only the exposed part of each ledge is swept, never what the next tier covers. */
function stack() {
  const profile = FrameProfile.from([layers[0].from, imageDepth])
  for (const [i, {from, wood, z}] of layers.entries()) {
    profile.line(from, z - depth, {material: wood}).line(from + inset, z, {material: cut})
    if (i + 1 < layers.length) {
      profile.line(layers[i + 1].from, z, {material: wood})
    }
  }
  for (let i = layers.length - 1; i >= 0; i--) {
    const {to, wood, z} = layers[i]
    profile.line(to - inset, z, {material: wood}).line(to, z - depth, {material: cut})
    profile.line(to, i ? layers[i - 1].z : frameBack, {material: wood})
  }
  return profile.line(layers[0].from, frameBack)
}
export const profile = stack()
// Read the reserved strips back from the section, including their wood and their actual UV endpoints. A chip on a ledge must continue the board’s grain without a seam.
const edges = chipBeds(profile)
export function carvedStack(halfWidth: number, halfHeight: number) {
  const moulding = sweepProfile(profile, halfWidth, halfHeight)
  moulding.get(cut)!.dispose()
  moulding.delete(cut)
  const left = frameTriangleBudget - moulding.values().reduce((sum, part) => sum + triangles(part), 0)
  const perimeter = edges.reduce((sum, {r}) => sum + 4 * (halfWidth + halfHeight + 2 * r), 0)
  // Four faces per tooth. Reserve six per edge per member: two for the split tooth at the miters and four for the minimum count on a very short side.
  const pitch = Math.max(0.014, perimeter / (left / 4 - 6 * edges.length))
  return joinFrame([...moulding, [0, carvedEdges(halfWidth, halfHeight, 0, pitch)], [1, carvedEdges(halfWidth, halfHeight, 1, pitch)]])
}

function chipBeds(section: FrameProfile) {
  let length = 0
  return section.points.slice(1).flatMap((b, i) => {
    const a = section.points[i]
    const start = length
    length += Math.hypot(b.r - a.r, b.z - a.z)
    if (a.material !== cut) {
      return []
    }
    const inner = b.z > a.z
    const [foot, top] = inner ? [a, b] : [b, a]
    return {
      r: foot.r,
      z: top.z,
      step: top.r - foot.r,
      wood: section.points[i - 1].material,
      footV: inner ? start : length,
      topV: inner ? length : start,
    }
  })
}
/** Each chip leaves four triangular faces on a bevel: the two flat lands of the uncut wood and the two facets of the V. At the bottom of the V the next chip meets it edge to edge. No bevel lies underneath. */
function carvedEdges(halfWidth: number, halfHeight: number, wood: number, pitch: number) {
  const runs = edges.filter(edge => edge.wood === wood).flatMap(edge => [0, 1, 2, 3].map(member => {
    const half = member % 2 === 0 ? halfWidth : halfHeight
    const distance = member % 2 === 0 ? halfHeight : halfWidth
    const count = Math.max(1, Math.floor((half + edge.r) * 2 / pitch))
    return {
      edge,
      member,
      half,
      distance,
      count,
    }
  }))
  const vertices = runs.reduce((sum, {count}) => sum + (count * 4 + 2) * 3, 0)
  const position = new BufferAttribute(new Float32Array(vertices * 3), 3)
  const uv = new BufferAttribute(new Float32Array(vertices * 2), 2)
  const shape = new BufferAttribute(new Float32Array(vertices * 4), 4)
  let cursor = 0
  for (const {edge: {r, z, step, footV, topV}, member, half, distance, count} of runs) {
    // Each row runs all the way to its own miter, so both faces of the last cut join the next board even on an oblong frame.
    const vertex = (fraction: number, reach: number, height: number, v: number) => [(fraction * 2 - 1) * (half + reach), reach, height, v] as const
    const tipV = footV + (topV - footV) * depth ** 2 / (step ** 2 + depth ** 2)
    const sign = member < 2 ? 1 : -1
    for (let i = 0; i <= count; i++) {
      const tip = vertex(i / count, r, z, tipV)
      const lo = Math.max(0, (i - 0.5) / count)
      const hi = Math.min(1, (i + 0.5) / count)
      const rim = [vertex(lo, r + step, z, topV), vertex(hi, r + step, z, topV), vertex(hi, r, z - depth, footV), vertex(lo, r, z - depth, footV)]
      for (const [j, start] of rim.entries()) {
        // Two half teeth meet tip to tip at the miter; no cut face between them.
        if (i === 0 && j === 3 || i === count && j === 1) {
          continue
        }
        const end = rim[(j + 1) % 4]
        for (const [along, reach, height, v] of step > 0 ? [start, tip, end] : [end, tip, start]) {
          const out = distance + reach
          if (member % 2 === 0) {
            position.setXYZ(cursor, sign * along, sign * out, height)
          } else {
            position.setXYZ(cursor, sign * out, -sign * along, height)
          }
          // Same member and lengthwise grain as the board, including across the fresh cuts.
          uv.setXY(cursor, along, v)
          shape.setXYZW(cursor++, member, reach, height < z ? 0.35 : 0, half)
        }
      }
    }
  }
  const part = new BufferGeometry
  part.setAttribute('position', position)
  part.setAttribute('uv', uv)
  part.setAttribute(frameShapeAttribute, shape)
  part.computeVertexNormals() // sharp, planar knife facets
  return part
}
