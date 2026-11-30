import {describe, expect, test} from 'bun:test'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import {isCanvasMaterialId} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import readCanvasMaterialParameters from '../../src/canvas_materials/lib/canvasMaterialParameters.ts'
import {paneJitter} from '../../src/canvas_materials/stained-glass/paneCell.ts'
import {leadWidth, panePitch} from '../../src/canvas_materials/stained-glass/StainedGlassCanvasMaterial.ts'

const additions = ['cyanotype', 'needlepoint', 'embossed', 'woodblock', 'stained-glass'] as const
describe('the five new canvas materials', () => {
  test.each(additions)('%s is available for native and new works independently', id => {
    expect(isCanvasMaterialId(id)).toBe(true)
    expect(canvasMaterials[id].title).toBeTruthy()
    expect(readCanvasMaterialParameters(`https://slop.gallery/?canvas_material=${id}`)).toEqual({canvas_material: id})
    expect(readCanvasMaterialParameters(`https://slop.gallery/?new_canvas_material=${id}`)).toEqual({new_canvas_material: id})
    expect(readCanvasMaterialParameters(`https://slop.gallery/?canvas_material=${id}&new_canvas_material=linen`)).toEqual({
      canvas_material: id,
      new_canvas_material: 'linen',
    })
  })
})

type Point = readonly [number, number]
/** A deterministic stand-in for the shader’s cell noise; every seed respects the same jitter bound. */
const random = (x: number, y: number, stream: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + stream * 74.7) * 43_758.5453
  return value - Math.floor(value)
}
const seed = (x: number, y: number): Point => [x + 0.5 + (random(x, y, 0) - 0.5) * paneJitter, y + 0.5 + (random(x, y, 1) - 0.5) * paneJitter]
/** The two-pass paneCell calculation, using a square neighborhood of the given radius. */
function paneAt([x, y]: Point, radius: number) {
  const seeds: Array<{
    d: number
    x: number
    y: number
  }> = []
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      const [sx, sy] = seed(Math.floor(x) + dx, Math.floor(y) + dy)
      seeds.push({
        x: sx - x,
        y: sy - y,
        d: (sx - x) ** 2 + (sy - y) ** 2,
      })
    }
  }
  seeds.sort((a, b) => a.d - b.d)
  const [nearest, ...others] = seeds
  const inset = Math.min(...others.map(other => (other.d - nearest.d) / (2 * Math.hypot(other.x - nearest.x, other.y - nearest.y))))
  return {
    nearest,
    inset,
  }
}
test('the lead’s antialiasing fits inside the pane search, with no missed short edges', () => {
  // Even the farthest seed in the containing cell is closer than any seed outside the 3 × 3 search. An outside bisector is at least half the difference away.
  const inside = (1 + paneJitter) / 2
  const outside = (3 - paneJitter) / 2
  const margin = (outside - Math.SQRT2 * inside) / 2
  expect(leadWidth / panePitch).toBeLessThan(margin)
  let samplesNearEdges = 0
  let largestError = 0
  let nearestError = 0
  // Compare the shader’s 3 × 3 search to a much wider search, including junctions and negative coordinates.
  for (let row = 0; row < 100; row++) {
    for (let column = 0; column < 100; column++) {
      const point: Point = [column / 24 - 2, row / 24 - 2]
      const local = paneAt(point, 1)
      const wide = paneAt(point, 3)
      nearestError = Math.max(nearestError, Math.abs(local.nearest.d - wide.nearest.d))
      if (!(wide.inset <= leadWidth / panePitch)) {
        continue
      }
      samplesNearEdges++
      largestError = Math.max(largestError, Math.abs(wide.inset - local.inset))
    }
  }
  expect(nearestError).toBeLessThan(1e-10)
  expect(samplesNearEdges).toBeGreaterThan(500)
  expect(largestError).toBeLessThan(1e-10)
})
