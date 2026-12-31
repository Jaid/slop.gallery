import type {GalleryMetalFinish} from '../../src/lib/materials/metals.ts'

import {describe, expect, test} from 'bun:test'

import MetalMaterial from 'metal-materials'
import {float} from 'three/tsl'
import {DoubleSide, MeshPhysicalNodeMaterial} from 'three/webgpu'

import FrameMetalMaterial, {blackIron, brass} from '../../src/frames/lib/materials/FrameMetalMaterial.ts'
import GiltMaterial from '../../src/frames/lib/materials/GiltMaterial.ts'
import ArmillaryRingMaterial from '../../src/lib/materials/ArmillaryRingMaterial.ts'
import guillocheGold from '../../src/lib/materials/guilloche.ts'
import metal, {createMetal, indoorMetal, metalFinishes} from '../../src/lib/materials/metals.ts'
import {studioEnvironment} from '../../src/lib/materials/studio.ts'

const finishes = Object.entries(metalFinishes) as Array<[string, GalleryMetalFinish]>
/** a color’s components, linear or from its sRGB hex */
const components = (tint: GalleryMetalFinish['color']) => (typeof tint === 'number' ? [tint >> 16 & 255, tint >> 8 & 255, tint & 255].map(value => value / 255) : [...tint])
describe('the gallery’s metals', () => {
  test('every finish compiles the same program as every other', () => {
    const materials = finishes.map(([, finish]) => createMetal(finish))
    try {
      const programs = new Set(materials.map(material => material.customProgramCacheKey()))
      expect(programs.size).toBe(1)
      for (const material of materials) {
        expect(material).toBeInstanceOf(MeshPhysicalNodeMaterial)
        expect(material.envMap).toBe(studioEnvironment)
        expect(material.mrtNode).toBe(materials[0].mrtNode)
      }
    } finally {
      for (const material of materials) {
        material.dispose()
      }
    }
  })
  test('each mirrors the studio as strongly as its finish tells, in the materials built on it too', () => {
    const {armillaryBronze, guillocheGold: turned} = metalFinishes
    for (const [id, finish] of finishes) {
      expect(metal(finish).envMapIntensity, id).toBe(finish.reflections ?? 0.5)
    }
    expect(guillocheGold(2).envMapIntensity).toBe(turned.reflections)
    const band = new ArmillaryRingMaterial(1, 0xFF_FF_FF)
    expect(band.envMapIntensity).toBe(armillaryBronze.reflections)
    band.dispose()
  })
  test('the indoor and the masked ones make one more program each', () => {
    const outdoors = createMetal(metalFinishes.brass)
    const indoors = [indoorMetal(metalFinishes.wroughtIron), createMetal(metalFinishes.armorSteel, {indoors: true})]
    const masked = [createMetal(metalFinishes.forgedSteel, {mask: 'steelMask'}), createMetal(metalFinishes.armorSteel, {
      mask: 'steelMask',
      side: DoubleSide,
    })]
    try {
      expect(indoors[0].customProgramCacheKey()).toBe(indoors[1].customProgramCacheKey())
      expect(masked[0].customProgramCacheKey()).toBe(masked[1].customProgramCacheKey())
      const programs = new Set([outdoors, indoors[0], masked[0]].map(material => material.customProgramCacheKey()))
      expect(programs.size).toBe(3)
      expect(masked[1].side).toBe(DoubleSide)
    } finally {
      for (const material of [outdoors, indoors[1], ...masked]) {
        material.dispose()
      }
    }
  })
  test('there is one shared material per finish and lighting, which lives as long as the page', () => {
    expect(metal(metalFinishes.gold)).toBe(metal(metalFinishes.gold))
    expect(metal(metalFinishes.gold)).toBeInstanceOf(MetalMaterial)
    expect(metal(metalFinishes.gold)).not.toBe(metal(metalFinishes.steel))
    expect(indoorMetal(metalFinishes.gold)).not.toBe(metal(metalFinishes.gold))
    expect(indoorMetal(metalFinishes.gold)).toBe(indoorMetal(metalFinishes.gold))
    expect(metal(metalFinishes.gold).name).toBe(metalFinishes.gold.title)
  })
  test('every finish stays within physical bounds', () => {
    for (const [id, finish] of finishes) {
      for (const [name, tint] of [['color', finish.color], ['patina', finish.patina?.color], ['wear', finish.wear?.color]] as const) {
        if (tint !== undefined) {
          expect(components(tint).every(value => value >= 0 && value <= 1), `${id} ${name}`).toBe(true)
        }
      }
      for (const value of [finish.roughness, finish.metalness ?? 1, finish.patina?.metalness ?? 1, finish.patina?.roughness ?? 0.5, finish.patina?.coverage ?? 0, finish.patina?.opacity ?? 1, finish.wear?.amount ?? 0, finish.lacquer?.amount ?? 0]) {
        expect(value, id).toBeGreaterThanOrEqual(0)
        expect(value, id).toBeLessThanOrEqual(1)
      }
    }
  })
  test('switch plates of any number of buttons share one engine-turned program', () => {
    expect(guillocheGold(2)).toBe(guillocheGold(2))
    expect(guillocheGold(3)).not.toBe(guillocheGold(2))
    expect(guillocheGold(3).buttons).toBe(3)
    expect(guillocheGold(3).customProgramCacheKey()).toBe(guillocheGold(2).customProgramCacheKey())
    expect(guillocheGold(2).customProgramCacheKey()).not.toBe(metal(metalFinishes.gold).customProgramCacheKey())
  })
  test('the three armillary bands share one program, each with its own radius, hue and bead', () => {
    const bands = [new ArmillaryRingMaterial(1.25, 0x80_C0_FF), new ArmillaryRingMaterial(1.51, 0xE0_C0_70)]
    try {
      expect(bands[0].customProgramCacheKey()).toBe(bands[1].customProgramCacheKey())
      bands[1].turnBead(0.25)
      expect([bands[1].armillary.x, bands[1].armillary.y]).toEqual([1.51, 0.25])
      expect(bands[0].armillary.y).toBe(0)
      expect(bands[0].inlayColor.equals(bands[1].inlayColor)).toBe(false)
    } finally {
      for (const band of bands) {
        band.dispose()
      }
    }
  })
  test('frame metals and gilding without relief share one program, whatever their finish', () => {
    const plain = [new GiltMaterial, new GiltMaterial({
      leafColor: [0.94, 0.69, 0.34],
      roughness: {
        burnished: 0.19,
        matte: 0.34,
      },
    }), new FrameMetalMaterial({metal: brass}), new FrameMetalMaterial({metal: blackIron})]
    const carved = [false, true].map(antialiased => new GiltMaterial({relief: {
      antialiased,
      depth: 0.002,
      height: () => float(0.001),
    }}))
    try {
      const programs = new Set(plain.map(material => material.customProgramCacheKey()))
      expect(programs.size).toBe(1)
      for (const material of carved) {
        programs.add(material.customProgramCacheKey())
      }
      expect(programs.size).toBe(3)
      expect(plain[1].metalMasking.x).toBeCloseTo(0.15)
    } finally {
      for (const material of Iterator.concat(plain, carved)) {
        material.dispose()
      }
    }
  })
})
