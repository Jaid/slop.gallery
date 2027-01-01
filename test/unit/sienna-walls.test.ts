import type {SiennaWallId} from '../../src/lib/materials/sienna/wallIds.ts'
import type {Node, NodeMaterial} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {DataTexture, TextureNode} from 'three/webgpu'

import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import {corniceBands, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {damaskRepeat} from '../../src/lib/materials/damask/motif.ts'
import DamaskWallpaperMaterial, {damaskCoverage} from '../../src/lib/materials/DamaskWallpaperMaterial.ts'
import {corniceFoot, halfWidth, railTop} from '../../src/lib/materials/sienna/field.ts'
import {readSiennaWall} from '../../src/lib/materials/sienna/forcedWall.ts'
import {createSiennaWall, siennaWallMaterials} from '../../src/lib/materials/sienna/index.ts'
import distanceField, {band} from '../../src/lib/materials/sienna/ornament/distanceField.ts'
import strata, {depth, length, height as strataHeight, width as strataWidth} from '../../src/lib/materials/sienna/strata/strata.ts'
import damaskDie, {damaskAt, height, width} from '../../src/lib/materials/sienna/tuned/damaskDie.ts'
import {siennaWallIds} from '../../src/lib/materials/sienna/wallIds.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import walls from './fixtures/gallery.ts'

const siennaWalls = walls.filter(wall => wall.room === 'sienna')
/** every texture the material reads */
function fields(material: NodeMaterial) {
  const textures = new Set<DataTexture>
  const seen = new Set<Node>
  const visit = (node: Node) => {
    if (seen.has(node)) {
      return
    }
    seen.add(node)
    if (node instanceof TextureNode && node.value instanceof DataTexture) {
      textures.add(node.value)
    }
    for (const child of node.getChildren()) {
      visit(child)
    }
  }
  visit(material.colorNode!)
  visit(material.normalNode!)
  return [...textures]
}
describe('the proposals for the Sienna’s walls', () => {
  test('?sienna_wall picks any of them and ignores unknown ids', () => {
    expect(readSiennaWall('http://localhost/')).toBe('')
    for (const id of siennaWallIds) {
      const url = `http://localhost/?sienna_wall=${id}`
      expect(readSiennaWall(url)).toBe(id)
      expect(readQueryOverrides(url)).toEqual({sienna_wall: id})
    }
    for (const value of ['', 'unknown', 'constructor', '__proto__']) {
      const url = `http://localhost/?sienna_wall=${value}`
      expect(readSiennaWall(url)).toBe('')
      expect(readQueryOverrides(url)).toBeUndefined()
    }
  })
  test('each has a material of its own, in the order of the ids', () => {
    expect(Object.keys(siennaWallMaterials)).toEqual([...siennaWallIds])
    const names = new Set<string>
    for (const id of siennaWallIds) {
      const material = createSiennaWall(id)
      expect(material).toBeInstanceOf(siennaWallMaterials[id])
      expect(material.colorNode, id).not.toBeNull()
      expect(material.normalNode, id).not.toBeNull()
      names.add(material.name)
      material.dispose()
    }
    expect(names.size).toBe(siennaWallIds.length)
  })
  test.each(['', ...siennaWallIds] as const)('“%s” covers all eight walls with one material and leaves their trim alone', (id: SiennaWallId | '') => {
    expect(siennaWalls).toHaveLength(8)
    const materials = new ArchitectureMaterials(id)
    try {
      const surfaces = new Set(siennaWalls.map(wall => materials.surface(wall)))
      expect(surfaces.size).toBe(1)
      const [surface] = surfaces
      expect(surface).toBeInstanceOf(id ? siennaWallMaterials[id] : DamaskWallpaperMaterial)
      for (const wall of siennaWalls) {
        expect(materials.trim(wall)).toBe(materials.joinery)
      }
    } finally {
      materials.dispose()
    }
  })
  test('they borrow their fields, which outlive them, and all share one grain', () => {
    const grains = new Set<DataTexture>
    for (const id of siennaWallIds) {
      const material = createSiennaWall(id)
      const textures = fields(material)
      const released: Array<string> = []
      for (const texture of textures) {
        expect(texture.generateMipmaps, texture.name).toBe(true)
        texture.addEventListener('dispose', () => released.push(texture.name))
      }
      const grain = textures.filter(({name}) => name === 'limeAndLeaf')
      expect(grain, id).toHaveLength(1)
      grains.add(grain[0])
      expect(textures.length, id).toBeGreaterThan(1)
      material.dispose()
      expect(released).toEqual([])
    }
    expect(grains.size).toBe(1)
  })
  test('the measures their workers know by heart are those of the room', () => {
    const [lower] = corniceBands
    for (const wall of siennaWalls) {
      const vestibule = wall.id.includes('vestibule_')
      expect(wall.width / 2 - wallFace).toBeCloseTo(vestibule ? halfWidth / 2 : halfWidth, 9)
      if (!vestibule) {
        expect(wall.height - lower.drop - lower.height / 2).toBeCloseTo(corniceFoot, 9)
      }
    }
    expect(railTop).toBe(1.4)
  })
})
describe('the tuned damask’s die', () => {
  const die = damaskDie()
  test('holds the original’s print, gilded as much as its far walls are', () => {
    expect(die).toHaveLength(width * height * 2)
    let gilded = 0
    for (let i = 1; i < die.length; i += 2) {
      gilded += die[i] / 255
    }
    expect(gilded / (width * height)).toBeCloseTo(damaskCoverage, 2)
  })
  test('tells gold from silk wherever the drawing does', () => {
    const [repeatWidth, repeatHeight] = damaskRepeat.size
    for (let y = 3; y < height; y += 17) {
      for (let x = 2; x < width; x += 13) {
        const distance = damaskAt((x + 0.5) * repeatWidth / 2 / width, (y + 0.5) * repeatHeight / height)
        if (Math.abs(distance) > 0.001) {
          expect(die[(y * width + x) * 2] < 128).toBe(distance < 0)
        }
      }
    }
  })
  test('meets its mirror image at both sides', () => {
    const [repeatWidth, repeatHeight] = damaskRepeat.size
    for (let y = 0; y < repeatHeight; y += 0.011) {
      for (const out of [0.01, 0.04, 0.11]) {
        expect(damaskAt(-out, y)).toBeCloseTo(damaskAt(out, y), 9)
        expect(damaskAt(repeatWidth / 2 - out, y)).toBeCloseTo(damaskAt(repeatWidth / 2 + out, y), 9)
      }
    }
  })
})
test('distances are taken to the edge the coverage draws, between the texels too', () => {
  const size = 48
  const center = 23.3
  const radius = 11.6
  const coverage = Float32Array.from({length: size * size}, (_, i) => Math.min(1, Math.max(0, radius - Math.hypot(i % size - center, Math.floor(i / size) - center) + 0.5)))
  const field = distanceField(coverage, size, size)
  for (const [i, distance] of field.entries()) {
    const exact = radius - Math.hypot(i % size - center, Math.floor(i / size) - center)
    if (Math.abs(exact) < band - 1) {
      expect(Math.abs(distance - exact)).toBeLessThan(0.15)
    } else {
      expect(Math.sign(distance)).toBe(Math.sign(exact))
    }
  }
})
test('the hill’s beds start over without a step, along them and up through them', () => {
  const pixels = strata()
  expect(pixels).toHaveLength(strataWidth * strataHeight * 4)
  expect(depth / strataHeight).toBeCloseTo(0.002, 6)
  expect(length / strataWidth).toBeCloseTo(0.0025, 6)
  const difference = (a: number, b: number) => Math.abs(pixels[a * 4] - pixels[b * 4])
  let seam = 0
  let inside = 0
  for (let y = 0; y < strataHeight; y++) {
    seam += difference(y * strataWidth, y * strataWidth + strataWidth - 1)
    inside += difference(y * strataWidth + 200, y * strataWidth + 201)
  }
  expect(seam).toBeLessThan(inside * 1.5)
})
