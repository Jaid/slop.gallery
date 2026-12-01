import type {BufferGeometry} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {frameBack, frameTriangleBudget} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {lattice, latticeRail} from '../../src/frames/kumiko/lattice.ts'
import {triangles} from '../../src/frames/lib/ornaments.ts'
import {chippedStrip} from '../../src/frames/tramp/chips.ts'
import {branch} from '../../src/frames/twig/branch.ts'

const budgets = [frameTriangleBudget, frameTriangleBudget * 4]
const material = new MeshBasicMaterial
/** Sends a ray square to a frame’s face, returning the depth of the first surface it meets. */
const probe = (geometry: BufferGeometry) => {
  const mesh = new Mesh(geometry, material)
  const ray = new Raycaster(new Vector3(0, 0, 1), new Vector3(0, 0, -1))
  return (x: number, y: number) => {
    ray.ray.origin.set(x, y, 1)
    return ray.intersectObject(mesh)[0]?.point.z
  }
}
describe('modernized frames', () => {
  test('large and thin custom works still fit both budgets and the dimensions used for placement', () => {
    const epsilon = 1e-6
    for (const id of ['barbizon', 'kumiko', 'tramp', 'twig'] as const) {
      const frame = frames[id]
      for (const [width, height] of [[0.08, 0.12], [12, 0.08], [0.08, 12], [3.7, 3.7]]) {
        for (const budget of budgets) {
          const geometry = frame.createGeometry(width, height, budget)
          try {
            expect(triangles(geometry)).toBeLessThanOrEqual(budget)
            const {min, max} = geometry.boundingBox!
            expect(min.z).toBeCloseTo(frameBack, 6)
            expect(max.z).toBeLessThanOrEqual(frame.front + epsilon)
            expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(width / 2 + frame.reach + epsilon)
            expect(Math.max(-min.y, max.y)).toBeLessThanOrEqual(height / 2 + frame.reach + epsilon)
            for (const name of ['position', 'normal', 'uv', 'frameShape']) {
              expect(geometry.getAttribute(name).array.every(Number.isFinite)).toBe(true)
            }
          } finally {
            geometry.dispose()
          }
        }
      }
    }
  })
  test('Barbizon’s corner and center carvings stand proud of the same torus in both presets', () => {
    for (const budget of budgets) {
      const geometry = frames.barbizon.createGeometry(1, 1, budget)
      try {
        const faceAt = probe(geometry)
        const rail = 0.608
        const torus = faceAt(0.25, rail)
        expect(faceAt(rail, rail) - torus).toBeGreaterThan(0.009)
        expect(faceAt(0, rail) - torus).toBeGreaterThan(0.009)
      } finally {
        geometry.dispose()
      }
    }
  })
  test('Kumiko has six clear apertures around the hub and keeps their face outlines in Cinematic', () => {
    const [regular, fine] = [false, true].map(detail => latticeRail(0.1, 1, detail))
    const middle = (lattice.to - lattice.from) / 2
    const rim = (mesh: BufferGeometry) => {
      const p = mesh.getAttribute('position')
      const keys = new Set<string>
      for (let index = 0; index < p.count; index++) {
        if (p.getZ(index) === Math.fround(lattice.face)) {
          keys.add(`${p.getX(index)},${p.getY(index)}`)
        }
      }
      return keys
    }
    try {
      for (const geometry of [regular, fine]) {
        const faceAt = probe(geometry)
        expect(faceAt(0, middle)).toBeCloseTo(lattice.face, 6)
        for (const [x, y] of [[0.022, 0], [0.013, 0.019], [-0.013, 0.019], [-0.022, 0], [-0.013, -0.019], [0.013, -0.019]]) {
          expect(faceAt(x, middle + y)).toBeUndefined()
        }
      }
      expect(rim(fine)).toEqual(rim(regular))
      expect(triangles(fine)).toBeGreaterThan(triangles(regular))
    } finally {
      regular.dispose()
      fine.dispose()
    }
  })
  test('Tramp cuts both arrises back in depth while leaving the heart of the board and its miter intact', () => {
    const layer = {
      from: 0.042,
      to: 0.07,
      z: -0.046,
    }
    const geometry = chippedStrip(0.2, layer, -0.058, 1, 1)
    try {
      const faceAt = probe(geometry)
      for (const edge of [layer.from + 0.001, layer.to - 0.001]) {
        expect(faceAt(0, edge)).toBeLessThan(layer.z - 0.004)
        expect(faceAt(0.2 + edge - 0.001, edge)).toBeCloseTo(layer.z, 6)
      }
      expect(faceAt(0, (layer.from + layer.to) / 2)).toBeCloseTo(layer.z, 6)
    } finally {
      geometry.dispose()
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
})
