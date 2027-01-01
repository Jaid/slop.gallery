import {expect, test} from 'bun:test'

import {DataTexture, TextureNode} from 'three/webgpu'

import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import {corniceBands, wallFace, wallOpeningTrim} from '../../src/lib/gallery/architectureDimensions.ts'
import {siennaChairRail} from '../../src/lib/gallery/sienna.ts'
import {readSiennaWall, siennaWalls} from '../../src/lib/gallery/sienna/wallParameter.ts'
import DamaskWallpaperMaterial from '../../src/lib/materials/DamaskWallpaperMaterial.ts'
import createSiennaWall, {finishes} from '../../src/lib/materials/sienna/index.ts'
import {measureWall} from '../../src/lib/materials/sienna/wallLayout.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import gallery from '../../src/worlds/gallery/index.ts'

const walls = gallery.room('sienna').walls()
test('?sienna_wall names one of the studies or the old paper, independently of the seed', () => {
  expect(Object.keys(finishes)).toEqual([...siennaWalls])
  expect(new Set(Object.values(finishes)).size).toBe(siennaWalls.length)
  for (const id of siennaWalls) {
    const query = `?sienna_wall=${id}`
    expect(readSiennaWall(`${query}&seed=37`)).toBe(id)
    expect(readQueryOverrides(query)).toEqual({sienna_wall: id})
  }
  for (const query of ['', '?sienna_wall', '?sienna_wall=unknown', '?sienna_wall=constructor', '?sienna_wall=__proto__']) {
    expect(readSiennaWall(query)).toBeUndefined()
    expect(readQueryOverrides(query)).toBeUndefined()
  }
})
test('all eight faces share the folded paper by default, but not their walnut trim or the Cell’s original damask', () => {
  const shared = new ArchitectureMaterials
  const first = shared.surface(walls[0])!
  let released = 0
  first.addEventListener('dispose', () => released++)
  try {
    expect(first).toBeInstanceOf(finishes.fold)
    expect(finishes.original).toBe(DamaskWallpaperMaterial)
    expect(walls).toHaveLength(8)
    for (const wall of walls) {
      expect(shared.surface(wall)).toBe(first)
      expect(shared.trim(wall)).toBe(shared.joinery)
    }
    expect(shared.surface(gallery.wall('vesper-south')!)).not.toBe(first)
    expect(released).toBe(0)
  } finally {
    shared.dispose()
  }
  expect(released).toBe(1)
})
test('the field fits the wainscot, cornice and both kinds of arch, with only whole pairs of birds', () => {
  for (const wall of walls) {
    const {size, arch} = measureWall(wall)
    const [half, top, width, pairs] = size.toArray()
    const hole = wall.holes?.[0]
    expect(half).toBeCloseTo(wall.width / 2 - wallFace, 8)
    expect(top + corniceBands[0].drop + corniceBands[0].height / 2).toBeCloseTo(wall.height, 8)
    expect(top).toBeGreaterThan(siennaChairRail)
    const short = wall.id.startsWith('sienna-vestibule_')
    expect(pairs).toBe((short ? 1 : 2) - (hole ? 1 : 0))
    expect(width).toBeGreaterThan(0)
    expect(2 * pairs * width).toBeLessThanOrEqual(half + Math.min(arch.x - arch.z, half))
    if (!hole) {
      continue
    }
    expect(arch.x).toBe(hole.u)
    expect(arch.z).toBeCloseTo(hole.width / 2 + wallOpeningTrim, 8)
    expect(arch.y + arch.z).toBeCloseTo(hole.height + wallOpeningTrim, 8)
  }
})
test('each graph borrows just its own fields, which are filtered and outlive it', () => {
  const fields = {
    fold: [],
    brocade: ['limeAndLeaf'],
    cordoba: ['cordoba', 'limeAndLeaf'],
    aviary: ['aviary', 'limeAndLeaf'],
    pelagic: ['limeAndLeaf', 'medusae'],
    original: [],
  }
  for (const id of siennaWalls) {
    const wall = createSiennaWall(id)
    const maps = new Set<DataTexture>
    let released = false
    const onDispose = () => {
      released = true
    }
    try {
      expect(wall).toBeInstanceOf(finishes[id])
      expect(wall.colorNode).not.toBeNull()
      expect(wall.normalNode).not.toBeNull()
      expect(wall.roughnessNode).not.toBeNull()
      for (const entry of [wall.colorNode, wall.normalNode, wall.emissiveNode]) {
        entry?.traverse(node => {
          if (node instanceof TextureNode && node.value instanceof DataTexture) {
            maps.add(node.value)
          }
        })
      }
      expect([...maps].map(map => map.name).toSorted()).toEqual(fields[id])
      for (const map of maps) {
        expect(map.generateMipmaps).toBe(true)
        map.addEventListener('dispose', onDispose)
      }
    } finally {
      wall.dispose()
      for (const map of maps) {
        map.removeEventListener('dispose', onDispose)
      }
    }
    expect(released).toBe(false)
  }
})
