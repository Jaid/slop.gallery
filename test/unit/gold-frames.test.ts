import type {PortraitFrameId} from '../../src/frames/index.ts'

import {expect, test} from 'bun:test'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import {frameBack} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {field, roundelRadius} from '../../src/frames/ravenna/GoldGlassMaterial.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'

const halfWidth = 0.8
const halfHeight = 0.45
/** Probe the actual front-facing triangles, including their material groups. A painted hole or a one-sided sheet won’t behave like a piercing or a leaf with a back. */
function specimen(id: PortraitFrameId, budget: number) {
  const frame = frames[id]
  const geometry = frame.createGeometry(halfWidth * 2, halfHeight * 2, budget)
  const mesh = new Mesh(geometry, frame.materials)
  return {
    cast(x: number, y: number, back = false) {
      const from = back ? -1 : 1
      const ray = new Raycaster(new Vector3(x, y, from), new Vector3(0, 0, -from))
      return ray.intersectObject(mesh, false)
    },
    [Symbol.dispose]: () => geometry.dispose(),
  }
}
for (const {frameTriangles} of [graphicsProfiles.heavy, graphicsProfiles.cinematic]) {
  test(`Lancet has two open lights, a pierced quatrefoil and detached shafts (budget ${frameTriangles})`, () => {
    using lancet = specimen('lancet', frameTriangles)
    for (const back of [false, true]) {
      const crest = (x: number, y: number) => lancet.cast(x, halfHeight + y, back)
      expect(crest(-0.031, 0.085)).toHaveLength(0)
      expect(crest(0.031, 0.085)).toHaveLength(0)
      expect(crest(0, 0.085).length).toBeGreaterThan(0) // the mullion between the lights
      expect(crest(0, 0.116)).toHaveLength(0)
      expect(crest(0, 0.139).length).toBeGreaterThan(0) // the hood above the quatrefoil
      expect(lancet.cast(halfWidth + 0.088, 0, back)).toHaveLength(0)
      expect(lancet.cast(halfWidth + 0.119, 0, back).length).toBeGreaterThan(0)
    }
  })
  test(`Ginkgo’s leaf poles spend no triangles on collapsed faces (budget ${frameTriangles})`, () => {
    const geometry = frames.ginkgo.createGeometry(1, 1, frameTriangles)
    try {
      const vertices = geometry.getAttribute('position')
      const a = new Vector3
      const b = new Vector3
      const c = new Vector3
      for (let i = 0; i < vertices.count; i += 3) {
        a.fromBufferAttribute(vertices, i)
        b.fromBufferAttribute(vertices, i + 1)
        c.fromBufferAttribute(vertices, i + 2)
        if (b.sub(a).cross(c.sub(a)).lengthSq() === 0) {
          throw new Error(`Collapsed Ginkgo face at vertex ${i}.`)
        }
      }
    } finally {
      geometry.dispose()
    }
  })
  test(`Ginkgo’s two fan lobes stand free of the rail, with a cleft between them and gold on both faces (budget ${frameTriangles})`, () => {
    using ginkgo = specimen('ginkgo', frameTriangles)
    for (const [x, y] of [[0.12, 0.09], [0.089, 0.122]]) {
      const [front] = ginkgo.cast(halfWidth + x, halfHeight + y)
      const [back] = ginkgo.cast(halfWidth + x, halfHeight + y, true)
      expect(front.face?.materialIndex).toBe(0)
      expect(front.face?.normal.z).toBeGreaterThan(0)
      expect(back.face?.materialIndex).toBe(0)
      expect(back.face?.normal.z).toBeLessThan(0)
      expect(front.point.z - back.point.z).toBeGreaterThan(0.0001)
    }
    expect(ginkgo.cast(halfWidth + 0.1, halfHeight + 0.1)).toHaveLength(0)
  })
  test(`the smalti stars and settings sit proud of the mosaic bed (budget ${frameTriangles})`, () => {
    using frame = specimen('smalti', frameTriangles)
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const x = sx * (halfWidth + 0.063)
        const y = sy * (halfHeight + 0.062)
        const [star, setting, mosaic] = frame.cast(x, y)
        expect(star.point.z - setting.point.z).toBeGreaterThan(0.005)
        expect(setting.point.z - mosaic.point.z).toBeGreaterThan(0.001)
        expect(star.point.z).toBeLessThanOrEqual(frames.smalti.front)
      }
    }
  })
  test(`Ravenna’s bezels enclose the star fields on both sides of every miter (budget ${frameTriangles})`, () => {
    using ravenna = specimen('ravenna', frameTriangles)
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const cast = (x: number, y: number) => ravenna.cast(sx * (halfWidth + field.middle + x), sy * (halfHeight + field.middle + y))
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const hits = cast(roundelRadius * dx, roundelRadius * dy)
          const rim = hits[0]
          const bed = hits.find(hit => hit.face?.materialIndex === 1)
          expect(rim.face?.materialIndex).toBe(0)
          expect(bed).toBeDefined()
          expect(rim.point.z).toBeGreaterThan(bed!.point.z + 0.001)
          expect(cast(0.5 * roundelRadius * dx, 0.5 * roundelRadius * dy)[0].face?.materialIndex).toBe(1)
        }
      }
    }
  })
}
test('the gold frames still fit their loose-work boxes on miniature and oversized custom works', () => {
  for (const frame of [frames.ginkgo, frames.lancet, frames.ravenna]) {
    for (const [width, height] of [[0.18, 0.11], [5.4, 3.6]]) {
      const geometry = frame.createGeometry(width, height)
      try {
        const {min, max} = geometry.boundingBox!
        // Close enough to rest on the floor on any side, but no projecting ornament outside the collider.
        for (const slack of [width / 2 + frame.reach - max.x, width / 2 + frame.reach + min.x, height / 2 + frame.reach - max.y, height / 2 + frame.reach + min.y, frame.front - max.z]) {
          expect(slack).toBeGreaterThanOrEqual(-1e-6)
          expect(slack).toBeLessThan(0.005)
        }
        expect(min.z).toBeCloseTo(frameBack, 6)
        expect(geometry.getAttribute('position').count / 3).toBeLessThanOrEqual(graphicsProfiles.heavy.frameTriangles)
      } finally {
        geometry.dispose()
      }
    }
  }
})
