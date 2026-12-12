import {describe, expect, test} from 'bun:test'

import {wallFace, wallOpeningTrim} from '../../src/lib/gallery/architectureDimensions.ts'
import {lodgeFloorboards, lodgeFloorOil} from '../../src/lib/gallery/lodge.ts'
import {siennaCeilingBoards, siennaRugSize, siennaRugThickness} from '../../src/lib/gallery/sienna.ts'
import {siennaWainscot} from '../../src/lib/gallery/siennaWainscot.ts'
import DamaskWallpaperMaterial, {damaskCoverage} from '../../src/lib/materials/DamaskWallpaperMaterial.ts'
import PersianRugMaterial, {rugBorder} from '../../src/lib/materials/PersianRugMaterial.ts'
import PlankFloorMaterial from '../../src/lib/materials/PlankFloorMaterial.ts'
import {createBoards, createJoinery, siennaFloorboards} from '../../src/lib/materials/woods.ts'
import walls, {rooms} from './fixtures/gallery.ts'

const sienna = rooms.find(room => room.id === 'sienna')!
const siennaWalls = walls.filter(wall => wall.room === 'sienna')
const panelWidth = 2
describe('the Sienna’s wainscot', () => {
  test('panels tile each wall in 2 m steps without running into an opening or past the wall’s ends', () => {
    for (const wall of siennaWalls) {
      const panels = siennaWainscot(wall)
      // The vestibule’s north and west walls hold 4 m arches, leaving piers too narrow for a 2 m panel; every other wall has room.
      if (wall.id === 'sienna-vestibule_north' || wall.id === 'sienna-vestibule_west') {
        expect(panels).toEqual([])
        continue
      }
      expect(panels.length).toBeGreaterThan(0)
      for (const u of panels) {
        expect(Math.abs(u) + panelWidth / 2).toBeLessThanOrEqual(wall.width / 2 + 1e-9)
        for (const hole of wall.holes ?? []) {
          expect(Math.abs(u - hole.u)).toBeGreaterThanOrEqual(hole.width / 2 + panelWidth / 2)
        }
      }
      // Neighbors butt against each other, so the paneling reads as one continuous run.
      for (let index = 1; index < panels.length; index++) {
        expect((panels[index] - panels[index - 1]) % panelWidth).toBeCloseTo(0)
      }
    }
    // Plain walls are paneled with as many centered 2 m bays as fit, in the vestibule too.
    for (const id of ['sienna-east', 'sienna-west']) {
      const wall = siennaWalls.find(candidate => candidate.id === id)!
      expect(siennaWainscot(wall)).toHaveLength(wall.width / panelWidth)
    }
    for (const id of ['sienna-vestibule_east', 'sienna-vestibule_south']) {
      const wall = siennaWalls.find(candidate => candidate.id === id)!
      expect(siennaWainscot(wall)).toEqual([-2, 0, 2])
    }
  })
  test('the arches by the corners take the place of whole panels, flanked by equal strips of damask', () => {
    for (const id of ['sienna-north', 'sienna-south']) {
      const wall = siennaWalls.find(candidate => candidate.id === id)!
      const [hole] = wall.holes!
      // along the wall toward the corner the arch stands by
      const toward = Math.sign(hole.u)
      const paneling = Math.max(...siennaWainscot(wall).map(u => toward * u + panelWidth / 2))
      const corner = wall.width / 2 - wallFace
      const [near, far] = [toward * hole.u - hole.width / 2, toward * hole.u + hole.width / 2]
      expect(near - paneling).toBeCloseTo(corner - far)
      expect(near - paneling).toBeGreaterThan(wallOpeningTrim)
    }
  })
})
describe('the Sienna’s floor', () => {
  test('the varnish is glossier than the matte fast stand-in, but never a mirror', () => {
    const heavy = new PlankFloorMaterial(siennaFloorboards, true)
    const fast = new PlankFloorMaterial(siennaFloorboards, false)
    try {
      expect(heavy.roughness).toBeLessThan(fast.roughness)
      expect(heavy.roughness).toBeGreaterThan(0.3)
    } finally {
      heavy.dispose()
      fast.dispose()
    }
  })
  test('rejects boards without a size', () => {
    for (const layout of [{
      ...siennaFloorboards.layout,
      width: 0,
    }, {
      ...siennaFloorboards.layout,
      length: [2, 1] as const,
    }, {
      ...siennaFloorboards.layout,
      length: [Number.NaN, 2] as const,
    }]) {
      expect(() => new PlankFloorMaterial({
        ...siennaFloorboards,
        layout,
      }, false)).toThrow(RangeError)
    }
  })
  test('the Sienna’s boards are straighter-grained than the Lodge’s rustic ones, and the shared board shader serves both, floors and ceilings alike', () => {
    expect(siennaFloorboards.timber.meander).toBeLessThan(lodgeFloorboards.timber.meander!)
    const floor = new PlankFloorMaterial(lodgeFloorboards, false, lodgeFloorOil)
    const ceiling = createBoards(siennaCeilingBoards, {roughness: 0.7})
    try {
      expect(floor.colorNode).not.toBeNull()
      expect(floor.normalNode).not.toBeNull()
      expect(ceiling.colorNode).toBe(floor.colorNode)
      expect(ceiling.roughnessNode).toBe(floor.roughnessNode)
    } finally {
      floor.dispose()
      ceiling.dispose()
    }
  })
})
describe('the Sienna’s damask', () => {
  test('builds a gilded print on matte silk', () => {
    const damask = new DamaskWallpaperMaterial
    try {
      expect(damask.colorNode).not.toBeNull()
      expect(damask.metalnessNode).not.toBeNull()
      expect(damask.roughnessNode).not.toBeNull()
      expect(damask.normalNode).not.toBeNull()
      expect(damask.map).toBeNull()
    } finally {
      damask.dispose()
    }
    expect(damaskCoverage).toBeGreaterThan(0.1)
    expect(damaskCoverage).toBeLessThan(0.5)
  })
  test('rejects a repeat without a size', () => {
    for (const options of [{repeat: [0, 1] as const}, {repeat: [1, Number.NaN] as const}, {scale: -1}]) {
      expect(() => new DamaskWallpaperMaterial(options)).toThrow(RangeError)
    }
  })
})
describe('the Sienna’s rug', () => {
  test('lies flat inside the room and leaves a field inside its border', () => {
    const [width, depth] = siennaRugSize
    expect(width).toBeLessThan(sienna.size[0])
    expect(depth).toBeLessThan(sienna.size[1])
    expect(siennaRugThickness).toBeGreaterThan(0)
    expect(siennaRugThickness).toBeLessThanOrEqual(0.02)
    expect(Math.min(width, depth)).toBeGreaterThan(rugBorder * 3)
    const rug = new PersianRugMaterial(siennaRugSize)
    try {
      expect(rug.colorNode).not.toBeNull()
      expect(rug.sheenNode).not.toBeNull()
      expect(rug.normalNode).not.toBeNull()
    } finally {
      rug.dispose()
    }
  })
  test('rejects rugs too small for their border', () => {
    expect(() => new PersianRugMaterial([1, 4])).toThrow(RangeError)
    expect(() => new PersianRugMaterial([Number.NaN, 4])).toThrow(RangeError)
  })
})
test('joinery wood shares one graph whichever axis its grain runs along', () => {
  const woods = (['x', 'z'] as const).map(axis => createJoinery(axis))
  try {
    for (const wood of woods) {
      expect(wood.colorNode).toBe(woods[0].colorNode)
      expect(wood.roughnessNode).not.toBeNull()
      expect(wood.normalNode).not.toBeNull()
      expect(wood.metalness).toBe(0)
    }
    expect(woods.map(wood => wood.wood.axis.toArray())).toEqual([[1, 0, 0, 0], [0, 0, 1, 0]])
  } finally {
    for (const wood of woods) {
      wood.dispose()
    }
  }
})
