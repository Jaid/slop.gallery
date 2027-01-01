import type PlanarMirrorMaterial from '../../src/lib/materials/PlanarMirrorMaterial.ts'

import {expect, test} from 'bun:test'

import hsl from 'okhsl'
import {PerspectiveCamera, Texture} from 'three/webgpu'

import {lodgeFloorboards, lodgeFloorOil} from '../../src/lib/gallery/lodge.ts'
import {moonfallPalette, moonfallSlate} from '../../src/lib/gallery/moonfall/palette.ts'
import ArchitecturalPlasterMaterial from '../../src/lib/materials/ArchitecturalPlasterMaterial.ts'
import createCellFloor from '../../src/lib/materials/cellFloor.ts'
import OnyxFloorMaterial from '../../src/lib/materials/floors/OnyxFloorMaterial.ts'
import TreadPlateFloorMaterial from '../../src/lib/materials/floors/TreadPlateFloorMaterial.ts'
import oak from '../../src/lib/materials/forge/floor/oak.ts'
import PavingMaterial, {createPaving} from '../../src/lib/materials/forge/floor/paving.ts'
import {CheckeredMarbleFloorMaterial} from '../../src/lib/materials/marble/index.ts'
import ParquetFloorMaterial from '../../src/lib/materials/ParquetFloorMaterial.ts'
import {parquets} from '../../src/lib/materials/parquets.ts'
import PlankFloorMaterial from '../../src/lib/materials/PlankFloorMaterial.ts'
import SlateFloorMaterial from '../../src/lib/materials/SlateFloorMaterial.ts'
import TerrazzoFloorMaterial, {venetianTerrazzo} from '../../src/lib/materials/TerrazzoFloorMaterial.ts'
import {TravertineFloorMaterial} from '../../src/lib/materials/travertine/index.ts'
import {siennaFloorboards} from '../../src/lib/materials/woods.ts'

/** the procedural floors with an optional planar mirror */
const floors: Array<[string, (reflections: boolean) => PlanarMirrorMaterial]> = [
  ['bookmatched onyx', reflections => new OnyxFloorMaterial([4, 5], reflections)],
  ['tread plate', reflections => new TreadPlateFloorMaterial([0, 0], reflections)],
  ['plank', reflections => new PlankFloorMaterial(siennaFloorboards, reflections)],
  ['oiled plank', reflections => new PlankFloorMaterial(lodgeFloorboards, reflections, lodgeFloorOil)],
  ['varnished plank', createCellFloor],
  ['parquet', reflections => new ParquetFloorMaterial(parquets.walnutHerringbone, reflections)],
  ['checkered marble', reflections => new CheckeredMarbleFloorMaterial({
    origin: [0, 0],
    tile: 1,
    reflections,
  })],
  ['travertine', reflections => new TravertineFloorMaterial({
    origin: [0, 0],
    tile: 1,
    reflections,
  })],
  ['terrazzo', reflections => new TerrazzoFloorMaterial({
    center: [0, 0],
    size: [8, 8],
    field: venetianTerrazzo,
    reflections,
  })],
  ['oak paving', reflections => new PavingMaterial(createPaving(oak), reflections)],
]
for (const [kind, create] of floors) {
  test(`${kind} floors shade themselves and mirror the room in heavy only, through the one filtered, nonrecursive reflection all floors share until the last lets go of it`, () => {
    const heavy = create(true)
    const other = create(true)
    const fast = create(false)
    let released = 0
    try {
      expect(heavy.reflection!.reflector.bounces).toBe(false)
      expect(heavy.reflection!.reflector.generateMipmaps).toBe(true)
      expect(heavy.outputNode).not.toBeNull()
      expect(other.reflection).toBe(heavy.reflection)
      expect(fast.reflection).toBeNull()
      expect(fast.outputNode).toBeNull()
      for (const material of [heavy, fast]) {
        expect(material.map).toBeNull()
        expect(material.colorNode).not.toBeNull()
        expect(material.roughnessNode).not.toBeNull()
        expect(material.metalness).toBe(0)
      }
      const target = heavy.reflection!.reflector.getRenderTarget(new PerspectiveCamera)
      target.addEventListener('dispose', () => released++)
      heavy.dispose()
      expect(released).toBe(0)
    } finally {
      for (const material of [heavy, other, fast]) {
        material.dispose()
      }
    }
    expect(released).toBe(1)
  })
}
test('Moonfall’s honed slate keeps its mineral shading without sampling the ceiling mirror', () => {
  const slate = new SlateFloorMaterial({
    craterRadius: 3,
    style: moonfallSlate(moonfallPalette(0)),
  })
  try {
    expect(slate.outputNode).toBeNull()
    expect(slate.colorNode).not.toBeNull()
    expect(slate.roughnessNode).not.toBeNull()
    expect(slate.metalnessNode).not.toBeNull()
  } finally {
    slate.dispose()
  }
})
test('architectural plaster adds procedural color, roughness and relief only in heavy', () => {
  const texture = new Texture
  const heavy = new ArchitecturalPlasterMaterial({
    baseColor: hsl.integer(168, 25, 52),
    map: texture,
    heavy: true,
    roughness: 0.9,
  })
  const fast = new ArchitecturalPlasterMaterial({
    baseColor: hsl.integer(168, 25, 52),
    map: texture,
    heavy: false,
    roughness: 0.9,
  })
  try {
    expect(heavy.map).toBeNull()
    expect(heavy.colorNode).not.toBeNull()
    expect(heavy.roughnessNode).not.toBeNull()
    expect(heavy.normalNode).not.toBeNull()
    expect(fast.map).toBe(texture)
    expect(fast.colorNode).toBeNull()
    expect(fast.roughnessNode).toBeNull()
    expect(fast.normalNode).toBeNull()
  } finally {
    heavy.dispose()
    fast.dispose()
    texture.dispose()
  }
})
