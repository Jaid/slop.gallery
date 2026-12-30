import {expect, test} from 'bun:test'

import {Vector3} from 'three/webgpu'

import {brokenRim} from '../../src/components/MoonfallCrater/rim.ts'
import lowerGallery from '../../src/lib/gallery/lowerGallery.ts'
import {moonfallCrater} from '../../src/lib/gallery/moonfall/config.ts'
import CraterGeometry from '../../src/lib/gallery/moonfall/CraterGeometry.ts'

test('Moonfall’s chipped lip closes against the crater without folds and stops before the posts, leaving collision alone', () => {
  const original = new CraterGeometry
  const slab = new Float32Array(original.floor.getAttribute('position').array)
  const bowl = new Float32Array(original.terrain.getAttribute('position').array)
  const rim = brokenRim(original)
  try {
    expect(original.floor.getAttribute('position').array).toEqual(slab)
    expect(original.terrain.getAttribute('position').array).toEqual(bowl)
    const edges = new Map<string, number>
    let area = 0
    let raised = 0
    for (const mesh of [rim.floor, rim.terrain]) {
      const positions = mesh.getAttribute('position')
      const index = mesh.index!
      const corners = [new Vector3, new Vector3, new Vector3]
      for (let i = 0; i < index.count; i += 3) {
        for (const [j, corner] of corners.entries()) {
          corner.fromBufferAttribute(positions, index.getX(i + j))
        }
        // Omit the underside and vertical faces of the extrusion.
        if (mesh === rim.floor && corners.some(point => point.y < -0.001)) {
          continue
        }
        const keys = corners.map(point => [...point].map(value => Math.round(value * 1e6)).join(','))
        for (const [j, key] of keys.entries()) {
          const edge = [key, keys[(j + 1) % 3]].toSorted().join('/')
          edges.set(edge, (edges.get(edge) ?? 0) + 1)
          const {x, y, z} = corners[j]
          if (!(y > 0.001 && Math.hypot(x, z) > moonfallCrater.radius)) {
            continue
          }
          raised++
          expect(Math.hypot(x, z)).toBeLessThan(moonfallCrater.fenceRadius - 0.18)
        }
        const [a, b, c] = corners
        const projected = b.sub(a).cross(c.sub(a)).y / 2
        expect(projected).toBeGreaterThan(0)
        area += projected
      }
    }
    expect(raised).toBeGreaterThan(0)
    // Only the four outer edges may remain unpaired, including where the finish gives way to regolith.
    expect(edges.values().filter(count => count !== 2).toArray()).toEqual([1, 1, 1, 1])
    const [width, depth] = lowerGallery.moonfall.size
    expect(area).toBeCloseTo(width * depth, 5)
  } finally {
    rim.dispose()
    original.dispose()
  }
})
