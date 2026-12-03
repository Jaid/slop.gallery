import type {PortraitFrameId} from '../../src/frames/index.ts'

import {describe, expect, test} from 'bun:test'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import {frameBack, frameTriangleBudget} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'

const budgets = [frameTriangleBudget, frameTriangleBudget * 4]
const modernized = ['adam', 'barbizon', 'kumiko', 'tramp', 'twig'] as const
/** Send rays straight at the top member of a 1 m square frame, away from the miters. */
function scan(id: PortraitFrameId, y: number, budget: number) {
  const frame = frames[id]
  const geometry = frame.createGeometry(1, 1, budget)
  const mesh = new Mesh(geometry, frame.materials)
  const ray = new Raycaster(new Vector3(0, y, 1), new Vector3(0, 0, -1))
  try {
    return Array.from({length: 100}, (_, index) => {
      ray.ray.origin.x = -0.4 + index * 0.008
      return ray.intersectObject(mesh, false).at(0)
    })
  } finally {
    geometry.dispose()
  }
}
describe('frame relief', () => {
  test.each(budgets)('Kumiko’s holes reach a separate recessed backing at %i triangles', budget => {
    const hits = scan('kumiko', 0.545, budget)
    expect(hits.every(Boolean)).toBe(true)
    const [slats, gaps] = [0, 1].map(material => hits.filter(hit => hit !== undefined).filter(hit => hit.face?.materialIndex === material))
    expect(slats.length).toBeGreaterThan(15)
    expect(gaps.length).toBeGreaterThan(65)
    expect(Math.max(...gaps.map(hit => hit.point.z))).toBeLessThan(Math.min(...slats.map(hit => hit.point.z)) - 0.007)
  })
  test('Tramp’s chip cuts leave an interrupted outline and tapered facets, not just shading', () => {
    const hits = scan('tramp', 0.604, frameTriangleBudget)
    const silhouette = hits.map(Boolean)
    expect(silhouette.filter(Boolean).length).toBeGreaterThan(45)
    expect(silhouette.filter(hit => !hit).length).toBeGreaterThan(25)
    expect(hits.some(hit => hit && Math.abs(hit.face!.normal.x) > 0.2)).toBe(true)
    // An extra budget doesn’t round off the cuts or move them.
    expect(scan('tramp', 0.604, frameTriangleBudget * 4).map(Boolean)).toEqual(silhouette)
  })
  test.each(budgets)('Adam’s white garlands stand proud of their blue ground at %i triangles', budget => {
    const hits = scan('adam', 0.554, budget)
    const garnish = hits.filter(hit => hit !== undefined).filter(hit => hit.face?.materialIndex === 1)
    const ground = hits.filter(hit => hit !== undefined).filter(hit => hit.face?.materialIndex === 2)
    expect(garnish.length).toBeGreaterThan(20)
    expect(ground.length).toBeGreaterThan(55)
    expect(Math.max(...garnish.map(hit => hit.point.z))).toBeGreaterThan(Math.max(...ground.map(hit => hit.point.z)) + 0.004)
  })
  test('Twig’s bark, saw cuts and nail heads are separate surfaces at both resolutions', () => {
    const frame = frames.twig
    for (const budget of budgets) {
      const geometry = frame.createGeometry(1, 1, budget)
      try {
        expect(geometry.groups.map(({materialIndex}) => materialIndex)).toEqual([0, 1, 2, 3])
        const [,, endGrain, ironwork] = geometry.groups
        const normal = geometry.getAttribute('normal')
        // Cut faces look outward along the branch, not forward like the painted panel.
        for (let vertex = endGrain.start; vertex < endGrain.start + endGrain.count; vertex++) {
          expect(Math.abs(normal.getZ(vertex))).toBeLessThan(0.9)
        }
        expect(ironwork.count / 3).toBe(4 * 12)
        // The narrow offshoot projects beyond the flat birch panel into otherwise empty space.
        expect(scan('twig', 0.582, budget).some(hit => hit?.face?.materialIndex === 1)).toBe(true)
      } finally {
        geometry.dispose()
      }
    }
  })
  test.each(modernized)('%s keeps its declared envelope and image opening when the relief is modeled', id => {
    const frame = frames[id]
    for (const [width, height] of [[1, 1], [4.47, 2.24], [0.61, 1.22]]) {
      const opening = frame.opening(width, height, 0.5)
      for (const budget of budgets) {
        const geometry = frame.createGeometry(width, height, budget)
        try {
          const box = geometry.boundingBox!
          expect(box.min.z).toBeCloseTo(frameBack, 6)
          expect(box.max.z).toBeLessThanOrEqual(frame.front + 1e-6)
          expect(Math.max(-box.min.x, box.max.x) - width / 2).toBeLessThanOrEqual(frame.reach + 1e-6)
          expect(Math.max(-box.min.y, box.max.y) - height / 2).toBeLessThanOrEqual(frame.reach + 1e-6)
          // Frontal ornament geometry cannot intrude into the sight opening used by inspection.
          const position = geometry.getAttribute('position')
          let clearance = Infinity
          for (let vertex = 0; vertex < position.count; vertex++) {
            if (position.getZ(vertex) <= frame.imageDepth + 1e-6) {
              continue
            }
            clearance = Math.min(clearance, Math.max(Math.abs(position.getX(vertex)) - opening.width / 2, Math.abs(position.getY(vertex)) - opening.height / 2))
          }
          expect(clearance).toBeGreaterThanOrEqual(-1e-6)
        } finally {
          geometry.dispose()
        }
      }
    }
  })
})
