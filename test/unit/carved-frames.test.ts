import type {PortraitFrameId} from '../../src/frames/index.ts'

import {expect, test} from 'bun:test'

import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {dentition, skull} from '../../src/frames/ossuary/skull.ts'
import {branch} from '../../src/frames/twig/branch.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import specimen, {halfHeight, halfWidth} from './helpers/frameSpecimen.ts'

const budgets = [graphicsProfiles.heavy.frameTriangles, graphicsProfiles.cinematic.frameTriangles]
/** Send rays straight at the top member of a square frame, away from the miters. */
function scan(id: PortraitFrameId, y: number, budget: number) {
  using work = specimen(id, budget, 1, 1)
  return Array.from({length: 100}, (_, index) => work.cast(-0.4 + index * 0.008, y).at(0))
}
test.each(budgets)('Kumiko’s holes reach a separate recessed backing at %i triangles', budget => {
  const hits = scan('kumiko', 0.545, budget)
  expect(hits.every(Boolean)).toBe(true)
  const [slats, gaps] = [0, 1].map(material => hits.filter(hit => hit !== undefined).filter(hit => hit.face?.materialIndex === material))
  expect(slats.length).toBeGreaterThan(15)
  expect(gaps.length).toBeGreaterThan(65)
  expect(Math.max(...gaps.map(hit => hit.point.z))).toBeLessThan(Math.min(...slats.map(hit => hit.point.z)) - 0.007)
})
test('Tramp’s chip cuts leave an interrupted outline and tapered facets, not just shading', () => {
  const hits = scan('tramp', 0.604, budgets[0])
  const silhouette = hits.map(Boolean)
  expect(silhouette.filter(Boolean).length).toBeGreaterThan(45)
  expect(silhouette.filter(hit => !hit).length).toBeGreaterThan(25)
  expect(hits.some(hit => hit && Math.abs(hit.face!.normal.x) > 0.2)).toBe(true)
    // An extra budget doesn’t round off the cuts or move them.
  expect(scan('tramp', 0.604, budgets[1]).map(Boolean)).toEqual(silhouette)
})
test('Maw has the same teeth with the same hinges and kinds in a film as in the room', () => {
  const hinges = budgets.map(budget => {
    using work = specimen('maw', budget)
    const {geometry} = work
    const point = geometry.getAttribute('position')
    const uv = geometry.getAttribute('uv')
    const shape = geometry.getAttribute(frameShapeAttribute)
    const roots = new Set<string>
    const {start, count} = geometry.groups.find(group => group.materialIndex === 1)!
    for (let i = start; i < start + count; i++) {
      const kind = shape.getX(i) - ornamentMember
      const angle = -(kind % 4) * Math.PI / 2
      // Recover the root from the pre-motion coordinates exactly as the bite and the enamel shader do.
      const x = point.getX(i) - (uv.getX(i) * Math.cos(angle) - uv.getY(i) * Math.sin(angle))
      const y = point.getY(i) - (uv.getX(i) * Math.sin(angle) + uv.getY(i) * Math.cos(angle))
      roots.add(`${kind}:${Math.round(x * 1e4)}:${Math.round(y * 1e4)}`)
    }
    return roots
  })
  expect(hinges[0].size).toBeGreaterThan(4)
  expect(hinges[1]).toEqual(hinges[0])
})
test('Ossuary has recessed sockets and two rows of separate teeth that turn with each skull', () => {
  const [cx, cy] = [halfWidth + 0.054, halfHeight + 0.054]
  const skullHeight = 0.094
  const gaps = budgets.map(budget => {
    using frame = specimen('ossuary', budget)
    const shape = frame.geometry.getAttribute(frameShapeAttribute)
    const sample = (x: number, y: number) => {
      const {face, point} = frame.cast(cx + x * skullHeight, cy + y * skullHeight)[0]
      return {
        point,
        piece: shape.getX(face!.a),
      }
    }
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
test('Twig’s end grain closes the bark mesh with consistently wound faces', () => {
  const parts = branch(0.82, 0.017, 1.12, 20, 23)
  const edges = new Map<string, number>
  try {
    for (const geometry of [parts.bark, parts.ends]) {
      const p = geometry.getAttribute('position')
      const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map(value => Math.round(value * 1e6)).join(',')
      for (let i = 0; i < p.count; i += 3) {
        const a = key(i)
        const b = key(i + 1)
        const c = key(i + 2)
          // Use directed edges: each must occur exactly once, with its opposite on the neighboring face.
        for (const [from, to] of [[a, b], [b, c], [c, a]]) {
          const id = `${from}:${to}`
          edges.set(id, (edges.get(id) ?? 0) + 1)
        }
      }
    }
    const defects = [...edges].filter(([edge, count]) => {
      const [from, to] = edge.split(':')
      return from === to || count !== 1 || edges.get(`${to}:${from}`) !== 1
    })
    expect(defects).toEqual([])
  } finally {
    parts.bark.dispose()
    parts.ends.dispose()
  }
})
