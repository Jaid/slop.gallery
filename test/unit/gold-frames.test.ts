import type {BufferAttribute, InterleavedBufferAttribute} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {Vector3} from 'three/webgpu'

import {frameBack, frameTriangleBudget} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import fittedOrnaments from '../../src/frames/lib/fittedOrnaments.ts'
import {ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {readFrame} from '../../src/frames/lib/frameParameter.ts'
import GiltMaterial from '../../src/frames/lib/materials/GiltMaterial.ts'
import Lobby from '../../src/rooms/lobby/Lobby.ts'
import Salon from '../../src/rooms/salon/Salon.ts'
import Vesper from '../../src/rooms/vesper/Vesper.ts'

const pointAt = (attribute: BufferAttribute | InterleavedBufferAttribute, index: number) => {
  const point = new Vector3
  return point.fromBufferAttribute(attribute, index)
}
describe('fitted ornament runs', () => {
  test('meet exactly from end to end on every member, within their shared limit', () => {
    for (const [halfWidth, halfHeight, inset, limit] of [[0.5, 0.75, 0.005, 40], [2.25, 1.12, -0.015, 28], [0.001, 0.2, 0.005, 24]]) {
      const spacing = 0.14
      const runs = fittedOrnaments(halfWidth, halfHeight, {
        inset,
        limit,
        spacing,
      })
      expect(runs.length).toBeLessThanOrEqual(limit)
      for (let member = 0; member < 4; member++) {
        const angle = -member * Math.PI / 2
        const placements = runs.filter(run => run.angle === angle)
        expect(placements.length).toBeGreaterThan(0)
        const half = member % 2 === 0 ? halfWidth : halfHeight
        const end = half - Math.min(inset, half / 2)
        const along = placements.map(({position, scale}) => {
          const center = position[0] * Math.cos(angle) + position[1] * Math.sin(angle)
          const width = (scale as readonly [number, number, number])[0] * spacing
          expect(width).toBeGreaterThan(0)
          return [center - width / 2, center + width / 2]
        })
        expect(along[0][0]).toBeCloseTo(-end, 10)
        expect(along.at(-1)![1]).toBeCloseTo(end, 10)
        for (let index = 1; index < along.length; index++) {
          expect(along[index][0]).toBeCloseTo(along[index - 1][1], 10)
        }
      }
    }
  })
  test('rejects invalid dimensions, spacing and limits rather than looping or making singular geometry', () => {
    expect(() => fittedOrnaments(1, 1, {
      inset: 0,
      limit: 4,
      spacing: 0,
    })).toThrow(RangeError)
    expect(() => fittedOrnaments(0, 1, {
      inset: 0,
      limit: 4,
      spacing: 0.1,
    })).toThrow(RangeError)
    expect(() => fittedOrnaments(1, 1, {
      inset: 0,
      limit: 3,
      spacing: 0.1,
    })).toThrow(RangeError)
    expect(() => fittedOrnaments(1, 1, {
      inset: Infinity,
      limit: 4,
      spacing: 0.1,
    })).toThrow(RangeError)
  })
})
describe('the three new gold frames', () => {
  const designs = [
    ['ginkgo', [1, 2, 3]],
    ['tracery', [1, 2]],
    ['arabesque', [1, 2, 3]],
  ] as const
  for (const [id, kinds] of designs) {
    test(`${id} has gilded relief facing out, finite geometry and an accurate physical envelope in both budgets`, () => {
      const frame = frames[id]
      expect(readFrame(`?frame=${id}`)).toBe(id)
      expect(frame.materials[0]).toBeInstanceOf(GiltMaterial)
      expect(frame.impactSound).toBe('gilt')
      for (const [width, height] of [[1.63, 0.92], [0.65, 0.8], [4.47, 2.24]]) {
        for (const budget of [frameTriangleBudget, frameTriangleBudget * 4]) {
          const geometry = frame.createGeometry(width, height, budget)
          try {
            const position = geometry.getAttribute('position')
            const normal = geometry.getAttribute('normal')
            const shape = geometry.getAttribute('frameShape')
            expect(position.count / 3).toBeLessThanOrEqual(budget)
            expect(geometry.boundingBox!.min.z).toBeGreaterThanOrEqual(frameBack - 1e-6)
            expect(geometry.boundingBox!.max.z).toBeLessThanOrEqual(frame.front + 1e-6)
            expect(Math.max(-geometry.boundingBox!.min.x, geometry.boundingBox!.max.x)).toBeLessThanOrEqual(width / 2 + frame.reach + 1e-6)
            expect(Math.max(-geometry.boundingBox!.min.y, geometry.boundingBox!.max.y)).toBeLessThanOrEqual(height / 2 + frame.reach + 1e-6)
            const seen = new Set<number>
            let nonfinite = 0
            let reversed = 0
            for (let index = 0; index < position.count; index += 3) {
              const points = [0, 1, 2].map(offset => pointAt(position, index + offset))
              const normals = [0, 1, 2].map(offset => pointAt(normal, index + offset))
              if (![...points, ...normals].every(vector => vector.toArray().every(Number.isFinite))) {
                nonfinite++
              }
              seen.add(shape.getX(index) - ornamentMember)
              // Allow collapsed tips and poles, but never a folded, back-facing piece of relief.
              const face = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]))
              const average = normals[0].clone().add(normals[1]).add(normals[2])
              if (face.lengthSq() > 1e-18) {
                if (face.dot(average) < -1e-10) {
                  reversed++
                }
              }
            }
            expect(nonfinite).toBe(0)
            expect(reversed).toBe(0)
            for (const kind of kinds) {
              expect(seen.has(kind)).toBe(true)
            }
          } finally {
            geometry.dispose()
          }
        }
      }
    })
  }
  test('cinematic detail keeps the same ornament anchors as fast and heavy graphics', () => {
    for (const [id, kind, atAnchor] of [
      ['ginkgo', 1, (_u: number, v: number) => v === 0],
      ['tracery', 1, (u: number, v: number) => u === 0 && v === 0.5],
      ['arabesque', 2, (u: number, v: number) => u === 0 && v === 0.5],
    ] as const) {
      const anchors = [frameTriangleBudget, frameTriangleBudget * 4].map(budget => {
        const geometry = frames[id].createGeometry(3.162, 3.162, budget)
        try {
          const position = geometry.getAttribute('position')
          const shape = geometry.getAttribute('frameShape')
          const uv = geometry.getAttribute('uv')
          const found = new Set<string>
          for (let index = 0; index < position.count; index++) {
            if (shape.getX(index) === ornamentMember + kind && atAnchor(uv.getX(index), uv.getY(index))) {
              found.add([position.getX(index), position.getY(index), position.getZ(index)].map(value => value.toFixed(5)).join(','))
            }
          }
          return found
        } finally {
          geometry.dispose()
        }
      })
      expect(anchors[0].size).toBeGreaterThan(50)
      expect(anchors[1]).toEqual(anchors[0])
    }
  })
  test('large works retain a dense run instead of stretching a handful of ornaments', () => {
    for (const [spacing, inset, limit] of [[0.14, 0.005, 92], [0.11, -0.015, 100], [0.14, 0.005, 70]]) {
      const runs = fittedOrnaments(4.47 / 2, 2.24 / 2, {
        spacing,
        inset,
        limit,
      })
      expect(runs.length).toBeGreaterThan(60)
      for (const run of runs) {
        expect((run.scale as readonly [number, number, number])[0]).toBeLessThan(1.5)
      }
    }
  })
  test('each design can appear naturally while the default room frames remain first', () => {
    const lobby = new Lobby
    const salon = new Salon
    const vesper = new Vesper
    expect(lobby.frame).toEqual(['barbizon', 'tracery'])
    expect(salon.frame).toEqual(['whistler', 'auricular', 'ginkgo'])
    expect(vesper.frame).toEqual(['louis', 'sgraffito', 'burl', 'arabesque'])
  })
})
