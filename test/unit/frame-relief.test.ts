import type PortraitFrame from '../../src/frames/base/PortraitFrame.ts'

import {expect, test} from 'bun:test'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import {frameTriangleBudget} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {lattice} from '../../src/frames/kumiko/asanoha.ts'
import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {dentition, skull} from '../../src/frames/ossuary/skull.ts'

const budgets = [frameTriangleBudget, frameTriangleBudget * 4]
const width = 1.633
const height = 0.919
const faceOn = new Vector3(0, 0, -1)
/** Probe the actual front-facing triangles, with neither a renderer nor the impression of relief a material can give a flat face. */
function study(frame: PortraitFrame, budget: number, w = width, h = height) {
  const geometry = frame.createGeometry(w, h, budget)
  const mesh = new Mesh(geometry, frame.materials)
  const shape = geometry.getAttribute(frameShapeAttribute)
  const cast = (origin: Vector3, direction: Vector3) => {
    const ray = new Raycaster(origin, direction)
    return ray.intersectObject(mesh).map(({face, point}) => ({
      piece: shape.getX(face!.a),
      point,
    }))
  }
  return {
    cast,
    geometry,
    face: (x: number, y: number) => cast(new Vector3(x, y, 0.1), faceOn),
    [Symbol.dispose]: () => geometry.dispose(),
  }
}
test('Barbizon casts sit proud of the cove with a clear eye in each mirrored scroll', () => {
  for (const budget of budgets) {
    using frame = study(frames.barbizon, budget)
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const corner = (dx: number, dy: number) => frame.face(sx * (width / 2 + dx), sy * (height / 2 + dy))
        const [fan, ground] = corner(0.082, 0.0819)
        expect(fan.piece).toBeGreaterThanOrEqual(ornamentMember)
        expect(ground.piece).toBeLessThan(ornamentMember)
        expect(fan.point.z - ground.point.z).toBeGreaterThan(0.01)
        for (const [x, y] of [[0.01, 0.112], [0.112, 0.01]]) {
          expect(corner(x, y)[0].piece).toBeGreaterThanOrEqual(ornamentMember)
        }
        for (const [x, y] of [[-0.032, 0.077], [0.077, -0.032]]) {
          expect(corner(x, y)[0].piece).toBeLessThan(ornamentMember)
        }
      }
      for (const [x, y] of [[0, sx * (height / 2 + 0.098)], [sx * (width / 2 + 0.098), 0]]) {
        const [oval, ground] = frame.face(x, y)
        expect(oval.piece).toBeGreaterThanOrEqual(ornamentMember)
        expect(oval.point.z - ground.point.z).toBeGreaterThan(0.01)
      }
    }
  }
})
test('a Kumiko leaf is open down to the stained bed and solid from the side', () => {
  const x = width / 2 + (lattice.from + lattice.to) / 2
  const y = height / 2 + (lattice.from + lattice.to) / 2
  for (const budget of budgets) {
    using frame = study(frames.kumiko, budget)
    const [joint] = frame.face(x + 0.0003, y - 0.0002)
    const [bed] = frame.face(x + 0.009, y + 0.006)
    expect(joint.point.z).toBeCloseTo(lattice.top, 6)
    expect(bed.point.z).toBeCloseTo(lattice.floor, 6)
    expect(joint.point.z - bed.point.z).toBeGreaterThan(0.009)
    const [wall] = frame.cast(new Vector3(bed.point.x, bed.point.y, (joint.point.z + bed.point.z) / 2), new Vector3(-1, 0, 0))
    expect(wall.piece).toBeGreaterThanOrEqual(ornamentMember)
    expect(bed.point.x - wall.point.x).toBeGreaterThan(0.005)
    expect(bed.point.x - wall.point.x).toBeLessThan(0.009)
  }
})
test('long and short Kumiko rails keep exactly the same apertures when their arrises are eased', () => {
  for (const [w, h] of [[0.8, 0.6], [1, 12], [12, 1]]) {
    const bores = budgets.map(budget => {
      using frame = study(frames.kumiko, budget, w, h)
      const position = frame.geometry.getAttribute('position')
      const shape = frame.geometry.getAttribute(frameShapeAttribute)
      expect(position.count / 3).toBeLessThanOrEqual(budget)
      const points = new Set<string>
      for (let i = 0; i < position.count; i++) {
        if (shape.getX(i) >= ornamentMember && position.getZ(i) === Math.fround(lattice.floor)) {
          points.add(`${position.getX(i)}:${position.getY(i)}`)
        }
      }
      return points
    })
    expect(bores[0].size).toBeGreaterThan(0)
    expect(bores[1]).toEqual(bores[0])
  }
})
test('Ossuary has recessed sockets and two rows of separate teeth that turn with each skull', () => {
  const [cx, cy] = [width / 2 + 0.054, height / 2 + 0.054]
  const skullHeight = 0.094
  const gaps = budgets.map(budget => {
    using frame = study(frames.ossuary, budget)
    const sample = (x: number, y: number) => frame.face(cx + x * skullHeight, cy + y * skullHeight)[0]
    expect(sample(0.135, 0.165).point.z - sample(0.135, 0.07).point.z).toBeGreaterThan(0.018)
    expect(sample(0, 0.03).point.z - sample(0, -0.065).point.z).toBeGreaterThan(0.012)
    // The animation recovers the pivot from pre-motion position.xy minus UV. Check every vertex, including the teeth on the three other miters.
    const {position, uv} = frame.geometry.attributes
    const skulls = frame.geometry.groups.find(group => group.materialIndex === 1)!
    let pivotError = 0
    for (let i = skulls.start; i < skulls.start + skulls.count; i++) {
      pivotError = Math.max(pivotError, Math.abs(Math.abs(position.getX(i) - uv.getX(i)) - cx), Math.abs(Math.abs(position.getY(i) - uv.getY(i)) - cy))
    }
    expect(pivotError).toBeLessThan(1e-6)
    return [[0.036, -0.192], [0.033, -0.252]].map(([pitch, y]) => {
      const row = Array.from({length: 8}, (_, i) => sample((i - 3.5) * pitch, y))
      const missing = row.filter(hit => hit.piece === ornamentMember)
      expect(missing).toHaveLength(1)
      const crowns = row.filter(hit => hit.piece > ornamentMember)
      expect(crowns).toHaveLength(7)
      expect(Math.min(...crowns.map(hit => hit.point.z)) - missing[0].point.z).toBeGreaterThan(0.008)
      return row.indexOf(missing[0])
    })
  })
  expect(gaps[1]).toEqual(gaps[0])
})
test('Ossuary’s jaw relief has no folded faces and every crown clears its neighbors', () => {
  for (const detail of [1, 2]) {
    const bone = skull(0.094, detail)
    try {
      const p = bone.getAttribute('position')
      let leastArea = Infinity
      for (let i = 0; i < p.count; i += 3) {
        const projected = (p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i)) - (p.getY(i + 1) - p.getY(i)) * (p.getX(i + 2) - p.getX(i))
        leastArea = Math.min(leastArea, projected)
      }
      expect(leastArea).toBeGreaterThan(0)
    } finally {
      bone.dispose()
    }
    for (let corner = 0; corner < 4; corner++) {
      const boxes = dentition(0.094, detail, corner).map(tooth => {
        tooth.computeBoundingBox()
        tooth.dispose()
        return tooth.boundingBox!
      })
      expect(boxes.some((box, i) => boxes.slice(i + 1).some(other => box.intersectsBox(other)))).toBe(false)
    }
  }
})
