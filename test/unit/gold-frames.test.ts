import type PortraitFrame from '../../src/frames/base/PortraitFrame.ts'

import {describe, expect, test} from 'bun:test'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import {frames} from '../../src/frames/index.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'

const width = 1.2
const height = 1
// Both the hung front and the back of a loose work are drawn single-sided. Probe the actual faces rather than the rectangular collider, which also encloses the open ornament.
function inspect(frame: PortraitFrame, budget: number) {
  const geometry = frame.createGeometry(width, height, budget)
  const mesh = new Mesh(geometry, frame.materials)
  const ray = new Raycaster
  return {
    [Symbol.dispose]: () => geometry.dispose(),
    hits(x: number, y: number, side: -1 | 1 = 1) {
      ray.set(new Vector3(x, y, side), new Vector3(0, 0, -side))
      return ray.intersectObject(mesh, false)
    },
  }
}
for (const budget of [graphicsProfiles.fast.frameTriangles, graphicsProfiles.cinematic.frameTriangles]) {
  describe(`gold frames at ${budget} triangles`, () => {
    test('even a miniature stays inside the bounds used for hanging and carrying, as does a wide altarpiece', () => {
      for (const [w, h] of [[0.04, 0.04], [6, 2]]) {
        for (const frame of [frames.ginkgo, frames.ravenna, frames.reliquary]) {
          const geometry = frame.createGeometry(w, h, budget)
          try {
            const {min, max} = geometry.boundingBox!
            expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(w / 2 + frame.reach + 1e-6)
            expect(Math.max(-min.y, max.y)).toBeLessThanOrEqual(h / 2 + frame.reach + 1e-6)
            expect(max.z).toBeLessThanOrEqual(frame.front + 1e-6)
            expect(geometry.getAttribute('position').count / 3).toBeLessThanOrEqual(budget)
          } finally {
            geometry.dispose()
          }
        }
      }
    })
    test('the projecting ginkgo blades have gilt on both sides and air between the leaves', () => {
      using frame = inspect(frames.ginkgo, budget)
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const x = sx * (width / 2 + 0.085)
          const y = sy * (height / 2 + 0.085)
          const face = frame.hits(x, y)[0].point.z
          const back = frame.hits(x, y, -1)[0].point.z
          expect(face - back).toBeGreaterThan(0.002)
          expect(face).toBeLessThanOrEqual(frames.ginkgo.front)
          expect(frame.hits(sx * (width / 2 - 0.018), y)).toHaveLength(0)
        }
      }
    })
    test('both lancets and the quatrefoil pierce the central gable but its mullion is solid', () => {
      using frame = inspect(frames.reliquary, budget)
      const rail = height / 2
      for (const side of [-1, 1] as const) {
        for (const x of [-0.026, 0.026]) {
          expect(frame.hits(x, rail + 0.079, side)).toHaveLength(0)
        }
        expect(frame.hits(0, rail + 0.106, side)).toHaveLength(0)
        expect(frame.hits(0, rail + 0.079, side).length).toBeGreaterThan(0)
      }
    })
    test('each Ravenna star and its setting sit proud of the mosaic bed', () => {
      using frame = inspect(frames.ravenna, budget)
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const x = sx * (width / 2 + 0.063)
          const y = sy * (height / 2 + 0.062)
          const [star, setting, mosaic] = frame.hits(x, y)
          expect(star.point.z - setting.point.z).toBeGreaterThan(0.005)
          expect(setting.point.z - mosaic.point.z).toBeGreaterThan(0.001)
          expect(star.point.z).toBeLessThanOrEqual(frames.ravenna.front)
        }
      }
    })
  })
}
