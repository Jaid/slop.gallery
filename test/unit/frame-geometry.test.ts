import type {Placement} from '../../src/frames/lib/frameGeometry.ts'
import type {BufferGeometry} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {PlaneGeometry} from 'three/webgpu'

import {assembleFrame, frameSample, joinFrame, ornament, place, sweepProfile, unburied} from '../../src/frames/lib/frameGeometry.ts'
import FrameProfile from '../../src/frames/lib/FrameProfile.ts'
import {block, dome, relief, sheet, triangles, tube, turned} from '../../src/frames/lib/ornaments.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const halfWidth = 0.6
const halfHeight = 0.4
/** a plain bar 4 cm wide, its face 2 cm in front of the frame’s middle and its back 2 cm behind it */
const bar = () => FrameProfile.from([0, 0])
  .line(0, 0.02)
  .line(0.04, 0.02)
  .line(0.04, -0.02)
  .line(0, -0.02)
const layout = (geometry: BufferGeometry) => Object.entries(geometry.attributes).map(([name, attribute]) => [name, attribute.itemSize, attribute.array.constructor.name, attribute.normalized])
test('a frame rehearsal draws one triangle per material in the vertex layout of a full frame', () => {
  const frame = assembleFrame([...sweepProfile(bar(), halfWidth, halfHeight)])
  const sample = frameSample(3)
  try {
    expect(sample.index).toBeNull()
    expect(layout(sample)).toEqual(layout(frame))
    expect(triangles(sample)).toBe(3)
    expect(sample.groups).toEqual([0, 1, 2].map(materialIndex => ({
      start: materialIndex * 3,
      count: 3,
      materialIndex,
    })))
  } finally {
    sample.dispose()
    frame.dispose()
  }
})
/** how many triangles the frame holds besides its moulding’s */
const ornamentTriangles = (profile: FrameProfile, part: BufferGeometry) => {
  const mouldingTriangles = sweepProfile(profile, halfWidth, halfHeight).values().reduce((sum, member) => sum + triangles(member), 0)
  const frame = assembleFrame([...sweepProfile(profile, halfWidth, halfHeight), [0, part]])
  try {
    return triangles(frame) - mouldingTriangles
  } finally {
    frame.dispose()
  }
}
/** a cube of 1 cm with its middle over the top member’s, its back `z` in front of the frame’s middle */
const cube = (z: number, spot: Placement['position'] = [0, halfHeight + 0.02, z]) => place(block(0.01, 0.01, 0.01), [{position: spot}])
/** a square plaque of 2 cm, 4 mm deep under a bevel of 1 mm */
const plaque = () => relief([[-0.01, -0.01], [0.01, -0.01], [0.01, 0.01], [-0.01, 0.01]], 0.004, {bevel: 0.001})
/** a rod of 8 mm lying along the middle of the top member’s face, its sides sunk 2 mm into it */
const sunkRod = () => tube([[-0.02, halfHeight + 0.02], [0, halfHeight + 0.02], [0.02, halfHeight + 0.02]], () => 0.004, () => 0.02, {sides: 4})
/** a square patch of 1 cm lying in the bar’s face in the middle of the top member, facing the viewer or, with `back`, the wall */
const patch = (back: boolean) => place(sheet(1, 1, (column, row) => [(column - 0.5) * 0.01, (row - 0.5) * 0.01, 0], {back}), [{position: [0, halfHeight + 0.02, 0.02]}])
describe('a profile’s solid', () => {
  // A face with a groove 1 cm wide and 2 cm deep cut into it, and a rebate under its outer edge.
  const {solid} = FrameProfile.from([0, 0])
    .line(0, 0.02)
    .line(0.02, 0.02)
    .line(0.02, 0)
    .line(0.03, 0)
    .line(0.03, 0.02)
    .line(0.05, 0.02)
    .line(0.05, 0)
    .line(0.04, 0)
    .line(0.04, -0.02)
    .line(0, -0.02)
  test('holds what lies within the outline or on it, and nothing in a groove, under an overhang or beyond its ends', () => {
    expect(solid.holdsDepths(0.01, -0.02, 0.02)).toBe(true)
    expect(solid.holdsDepths(0.01, 0, 0.0201)).toBe(false)
    expect(solid.holdsDepths(0.025, -0.01, 0)).toBe(true)
    expect(solid.holdsDepths(0.025, 0.01, 0.01)).toBe(false)
    expect(solid.holdsDepths(0.045, 0.01, 0.01)).toBe(true)
    expect(solid.holdsDepths(0.045, -0.01, -0.01)).toBe(false)
    expect(solid.holdsDepths(0.045, -0.01, 0.01)).toBe(false)
    expect(solid.holdsDepths(-0.001, 0, 0)).toBe(false)
    expect(solid.holdsDepths(0.051, 0.01, 0.01)).toBe(false)
    // The groove’s wall belongs to the solid beside it.
    expect(solid.holdsDepths(0.02, 0.01, 0.02)).toBe(true)
    expect(solid.holdsDepths(0.03, 0.01, 0.02)).toBe(true)
  })
  test('holds a triangle only if no part of it leaves the outline between its corners', () => {
    expect(solid.holdsTriangle(0.001, -0.019, 0.019, -0.019, 0.01, 0.019)).toBe(true)
    // across the stretches under the groove
    expect(solid.holdsTriangle(0.005, -0.015, 0.035, -0.015, 0.025, -0.001)).toBe(true)
    // Its corners lie in the solid on either side of the groove and under it, but its upper edge runs through the groove’s air.
    expect(solid.holdsDepths(0.01, 0.015, 0.015)).toBe(true)
    expect(solid.holdsDepths(0.035, 0.015, 0.015)).toBe(true)
    expect(solid.holdsDepths(0.025, -0.01, -0.01)).toBe(true)
    expect(solid.holdsTriangle(0.01, 0.015, 0.035, 0.015, 0.025, -0.01)).toBe(false)
    // A corner dips into the rebate under the outer edge.
    expect(solid.holdsTriangle(0.035, 0.01, 0.045, 0.01, 0.045, -0.005)).toBe(false)
    // Seen along the member, a triangle is a line straight up.
    expect(solid.holdsTriangle(0.01, -0.01, 0.01, 0.01, 0.01, 0.02)).toBe(true)
    expect(solid.holdsTriangle(0.025, -0.01, 0.025, 0.01, 0.025, 0)).toBe(false)
  })
  test('follows the profile as it is drawn', () => {
    const profile = FrameProfile.from([0, 0]).line(0, 0.02).line(0.04, 0.02)
    const open = profile.solid
    expect(profile.solid).toBe(open)
    profile.line(0.04, -0.02).line(0, -0.02)
    expect(profile.solid).not.toBe(open)
    expect(profile.solid.holdsDepths(0.02, -0.015, -0.015)).toBe(true)
  })
})
describe('ornaments', () => {
  test('a turned ornament and a dome close to a single triangle a side at their crown', () => {
    const boss = turned([[0.02, 0], [0.015, 0.006], [0, 0.008]], 12)
    expect(triangles(boss)).toBe(12 * 3)
    expect(collapsedTriangles(boss)).toBe(0)
    // eight sides and three rings unless told otherwise
    const stud = dome(0.006, 0.004)
    expect(triangles(stud)).toBe(8 * 5)
    expect(collapsedTriangles(stud)).toBe(0)
    // A ring keeps both triangles of every side.
    expect(triangles(turned([[0.02, 0], [0.02, 0.004], [0.015, 0.004]], 12))).toBe(12 * 4)
  })
  test('a sheet drops the triangles its pole and a tip it closes to leave without area', () => {
    const rosette = sheet(8, 3, (column, row) => {
      const angle = column / 8 * Math.PI * 2
      return [Math.cos(angle) * row * 0.01, Math.sin(angle) * row * 0.01, 0.003 * (3 - row)]
    }, {
      pole: true,
      wrap: true,
    })
    expect(triangles(rosette)).toBe(8 * 5)
    // A leaf closing to a point at both of its ends, without naming either a pole.
    const leaf = sheet(6, 2, (column, row) => [column * 0.01, (row - 1) * 0.004 * Math.sin(Math.PI * column / 6), 0.002])
    expect(triangles(leaf)).toBe(6 * 2 * 2 - 4)
    expect(collapsedTriangles(leaf)).toBe(0)
  })
  test('a rod tapering to nothing closes its ends without collapsed triangles', () => {
    const rod = tube([[0, 0], [0.01, 0], [0.02, 0], [0.03, 0]], t => 0.003 * Math.sin(Math.PI * t), () => 0, {sides: 4})
    expect(collapsedTriangles(rod)).toBe(0)
    expect(triangles(rod)).toBeLessThan(3 * 6 * 2)
  })
  test('a relief rises straight from a flat back as wide as its sides to its beveled front', () => {
    const part = plaque()
    part.computeBoundingBox()
    const box = part.boundingBox!
    expect(box.min.z).toBe(0)
    expect(box.max.z).toBeCloseTo(0.005, 9)
    expect(box.max.x).toBeCloseTo(0.011, 9)
    expect(box.min.y).toBeCloseTo(-0.011, 9)
    const position = part.getAttribute('position')
    const normal = part.getAttribute('normal')
    let widest = 0
    let backTriangles = 0
    for (let corner = 0; corner < position.count; corner += 3) {
      const depths = [0, 1, 2].map(offset => position.getZ(corner + offset))
      if (Math.max(...depths) > 0) {
        // Nothing but the back faces the wall: no edge rounded under.
        expect(normal.getZ(corner)).toBeGreaterThan(-1e-9)
        continue
      }
      backTriangles++
      expect(normal.getZ(corner)).toBeCloseTo(-1, 9)
      widest = Math.max(widest, ...[0, 1, 2].map(offset => Math.abs(position.getX(corner + offset))))
    }
    expect(backTriangles).toBeGreaterThan(0)
    expect(widest).toBeCloseTo(0.011, 9)
    expect(collapsedTriangles(part)).toBe(0)
    // Without a bevel, it is a plain slab.
    expect(triangles(relief([[-0.01, -0.01], [0.01, -0.01], [0.01, 0.01], [-0.01, 0.01]], 0.004))).toBe(12)
  })
  test('a fine outline can discard slivers that would collapse when placed at a distant corner', () => {
    const strip = new PlaneGeometry(0.01, 5e-7)
    const whole = ornament(strip.clone())
    const trimmed = ornament(strip, {minimumWidth: 1e-6})
    expect(triangles(whole)).toBe(2)
    expect(triangles(trimmed)).toBe(0)
    whole.dispose()
    trimmed.dispose()
  })
  test('an ornament drops its index and the triangles without area of whatever it is handed', () => {
    const plane = new PlaneGeometry(1, 1, 2, 1)
    // Its middle column pulled onto its left edge leaves the two triangles between them flat.
    const position = plane.getAttribute('position')
    for (let vertex = 0; vertex < position.count; vertex++) {
      if (position.getX(vertex) === 0) {
        position.setX(vertex, -0.5)
      }
    }
    const part = ornament(plane)
    expect(part.index).toBeNull()
    expect(triangles(part)).toBe(2)
    expect(Object.keys(part.attributes).toSorted()).toEqual(['frameShape', 'normal', 'position', 'uv'])
  })
})
describe('what a moulding buries', () => {
  test('a frame keeps of an ornament sunk into its moulding only what stands out of it', () => {
    // Half sunk: its back lies in the bar, its sides stand out of it.
    expect(ornamentTriangles(bar(), cube(0.015))).toBe(10)
    // Standing on the bar’s face, its back lies on it and faces into it.
    expect(ornamentTriangles(bar(), cube(0.02))).toBe(10)
    // Over the miter, where either member’s face is under it.
    expect(ornamentTriangles(bar(), cube(0.015, [halfWidth + 0.02, halfHeight + 0.02, 0.015]))).toBe(10)
    expect(ornamentTriangles(bar(), cube(0.015, [-halfWidth - 0.02, 0, 0.015]))).toBe(10)
    // Sunk altogether, nothing of it is left to merge.
    expect(ornamentTriangles(bar(), cube(0.005))).toBe(0)
  })
  test('what the moulding does not hold stays whole', () => {
    // floating over the face, hanging over the outer edge, reaching in over the opening and sunk in the air beside the bar
    for (const spot of [[0, halfHeight + 0.02, 0.021], [0, halfHeight + 0.04, 0.015], [0, halfHeight, 0.015], [0, halfHeight + 0.06, 0], [0, 0, 0]] as const) {
      expect(ornamentTriangles(bar(), cube(spot[2], spot))).toBe(12)
    }
  })
  test('a sheet lying in the moulding’s face shows if it faces out of it and is buried if it faces into it', () => {
    expect(ornamentTriangles(bar(), patch(false))).toBe(2)
    expect(ornamentTriangles(bar(), patch(true))).toBe(0)
  })
  test('a relief on the moulding’s face loses its back, a rod along it the sides sunk under it', () => {
    const whole = triangles(plaque())
    expect(whole).toBe(4 + 5 * 8)
    // Its back cap and the two rings widening it out to the sides lie on the face.
    expect(ornamentTriangles(bar(), place(plaque(), [{position: [0, halfHeight + 0.02, 0.02]}]))).toBe(whole - 2 - 2 * 8)
    expect(triangles(sunkRod())).toBe(2 * 6 * 2)
    expect(ornamentTriangles(bar(), sunkRod())).toBe(2 * 4 * 2)
  })
  test('a frame can join a moving ornament without trimming the skirt its vertex shader can turn into sight', () => {
    const frame = joinFrame([...sweepProfile(bar(), halfWidth, halfHeight), [1, cube(0.005)]])
    try {
      expect(frame.groups.map(group => group.materialIndex)).toEqual([0, 1])
      expect(frame.groups[1].count).toBe(12 * 3)
    } finally {
      frame.dispose()
    }
  })
  test('a frame can drop what its moulding buries before it counts what is left', () => {
    const moulding = sweepProfile(bar(), halfWidth, halfHeight)
    const sunk = unburied(cube(0.015), moulding.values())
    expect(triangles(sunk)).toBe(10)
    // Nothing buries anything without a moulding, and a moulding stays whole.
    expect(triangles(unburied(cube(0.015), []))).toBe(12)
    const [member] = moulding.values()
    expect(unburied(member, moulding.values())).toBe(member)
    const frame = assembleFrame([...moulding, [0, sunk]])
    expect(frame.groups).toHaveLength(1)
    frame.dispose()
  })
})
