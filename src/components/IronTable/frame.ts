import type {IronTable} from '#src/lib/gallery/ironTable.ts'
import type {Shape} from 'three/webgpu'

import {BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute} from 'three/webgpu'

import {mergeParts} from '#src/lib/geometry.ts'

export type Frame = {
  /** the fittings, including the beads and bolt heads */
  alloy: number
  /** One cheek of a casting, from the inside face of a post down from the apron. */
  cheek: () => Shape
  /** enamel, worn through to iron at the arrises */
  paint: number
  /** depth of the folded steel bed under the overhang */
  reveal: number
  trim: number
}

/** All castings, stretchers, collars and hardware share a draw, including the fittings in another metal. */
export function frame(table: IronTable, style: Frame, plumbing = false) {
  const {apron: [apron, thickness], frameZ, height, leg, legs, legZ, length, overhang, stretcher: [tie, gauge], top} = table
  const seat = height - top
  const shoulder = seat - apron
  const middle = (legZ[0] + legZ[1]) / 2
  const span = length - 2 * overhang
  const shaft = leg + 0.01
  const depth = frameZ[1] - frameZ[0]
  const parts: Array<BufferGeometry> = []
  function add(part: BufferGeometry, x: number, y: number, z: number, fitting = 0) {
    part.deleteAttribute('uv')
    const n = part.getAttribute('normal')
    const data = []
    for (let i = 0; i < n.count; i++) {
      const major = Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i)))
      data.push(fitting, Math.min(1, (1 - major) * 4))
    }
    part.setAttribute('hardware', new Float32BufferAttribute(data, 2))
    parts.push(part.translate(x, y, z))
  }
  // The channels turn at the ends. Work in a local elevation looking along −z, with the web at z = 0 and the flanges coming forward.
  for (const end of [false, true]) {
    for (const sign of [-1, 1]) {
      const z = end ? sign * span / 2 : frameZ[sign > 0 ? 1 : 0]
      const put = (part: BufferGeometry, u: number, y: number, offset: number, metal = 0) => {
        if (end) {
          add(part.rotateY(Math.PI / 2), z + sign * offset, y, middle + u, metal)
        } else {
          add(part, u, y, z + sign * offset, metal)
        }
      }
      const run = end ? depth - 2 * thickness : span
      const rail = (w: number, h: number, d: number, y: number, offset: number, metal = 0, caps = true) => put(stock(w, h, d, 0.003, caps).rotateZ(Math.PI / 2), 0, y, offset, metal)
      rail(run, apron - 0.027, thickness, seat - apron / 2 + 0.0005, -thickness / 2)
      const flange = end ? depth - 0.1 : span + 0.032
      rail(flange, 0.014, 0.066, shoulder + 0.007, -0.017)
      rail(flange, 0.013, 0.066, seat - 0.0065, -0.017)
      rail(run, style.trim, 0.006, shoulder + 0.023, 0.002, 1)
      // A lip just back from the nosing: a dark reveal and the edge of a flat bed of iron supporting the overhang.
      const lip = (end ? overhang : (sign > 0 ? table.back : overhang)) - 0.026
      const fascia = end ? table.depth - 0.096 : length - 0.052
      const shift = end ? -middle : 0
      put(stock(fascia, style.reveal, 0.022, 0.005).rotateZ(Math.PI / 2), shift, seat - style.reveal / 2, lip - 0.011)
      put(stock(fascia, 0.007, 0.005, 0.002).rotateZ(Math.PI / 2), shift, seat - style.reveal + 0.009, lip + 0.002, 1)
      const reach = end ? legZ[1] - legZ[0] : legs.at(-1)! - legs[0]
      // The outlet collar sweeps past the back stretcher at the bench’s yaw limit. Mill its upper face down, leaving the full section everywhere else.
      const clearance = plumbing && !end && sign > 0
      rail(reach - shaft, clearance ? gauge - 0.008 : gauge + 0.009, gauge, clearance ? tie - 0.004 : tie, -0.003 - leg / 2, 0, false)
      // Shouldered fasteners at the posts; another bolt over the toe of each haunch.
      for (const side of [-1, 1]) {
        for (const bite of [0, 0.225]) {
          const bolt = new CylinderGeometry(0.013, 0.017, 0.01, 8)
          // The back cap is buried in the web.
          bolt.setIndex([...bolt.index!.array.subarray(0, 8 * 9)])
          put(bolt.rotateX(sign * Math.PI / 2), side * (reach / 2 - bite), seat - 0.048, 0.004, 1)
        }
      }
    }
  }
  const casting = new ExtrudeGeometry(style.cheek(), {
    depth: 0.021,
    bevelEnabled: false,
    curveSegments: 7,
  })
  casting.translate(0, 0, -0.0105)
  for (const x of legs) {
    for (const z of legZ) {
      const post = (lower: number, upper: number, extra: number, metal = 0, caps = true) => add(stock(upper - lower, leg + extra, leg + extra, 0.006, caps), x, (upper + lower) / 2, z, metal)
      post(0, 0.012, 0.03)
      post(0.012, 0.066, 0.019)
      post(0.066, shoulder - 0.099, shaft - leg, 0, false)
      post(tie - 0.036, tie + 0.036, 0.022)
      post(tie + 0.036, tie + 0.046, 0.024, 1)
      post(shoulder - 0.099, shoulder - 0.085, 0.026, 1)
      post(shoulder - 0.085, shoulder - 0.022, 0.018, 0, false)
      post(shoulder - 0.022, shoulder, 0.03)
      const inward = x < 0 ? 1 : -1
      const across = z < middle ? 1 : -1
      add(casting.clone().rotateY(inward < 0 ? Math.PI : 0), x + inward * shaft / 2, shoulder, z)
      add(casting.clone().rotateY(-across * Math.PI / 2), x, shoulder, z + across * shaft / 2)
    }
  }
  casting.dispose()
  return mergeParts(parts)
}

/** A cut length of stock. Bevel just the long arrises; the saw cuts generally disappear into a joint. */
function stock(span: number, width: number, depth: number, bevel = 0.003, caps = true) {
  const a = width / 2
  const b = depth / 2
  const r = Math.min(bevel, a * 0.45, b * 0.45)
  const ends = [[-a + r, -b], [a - r, -b], [a, -b + r], [a, b - r], [a - r, b], [-a + r, b], [-a, b - r], [-a, -b + r]]
  const positions = []
  const indices = []
  const half = span / 2
  for (const [i, [x, z]] of ends.entries()) {
    const [u, v] = ends[(i + 1) % ends.length]
    const k = positions.length / 3
    positions.push(x, -half, z, x, half, z, u, half, v, u, -half, v)
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  if (caps) {
    for (const y of [-half, half]) {
      const k = positions.length / 3
      for (const [x, z] of ends) {
        positions.push(x, y, z)
      }
      for (let i = 1; i < ends.length - 1; i++) {
        indices.push(k, k + i + (y > 0 ? 1 : 0), k + i + (y > 0 ? 0 : 1))
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
