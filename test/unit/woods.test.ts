import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import WoodMaterial from 'wood-materials'
import {oak, walnut} from 'wood-materials/timbers.ts'

import FrameWoodMaterial from '../../src/frames/lib/materials/FrameWoodMaterial.ts'
import {lodgeFloorboards, lodgeFloorOil} from '../../src/lib/gallery/lodge.ts'
import EndGrainMaterial from '../../src/lib/materials/forge/EndGrainMaterial.ts'
import LodgeTimberMaterial from '../../src/lib/materials/LodgeTimberMaterial.ts'
import LodgeWoodMaterial from '../../src/lib/materials/LodgeWoodMaterial.ts'
import ParquetFloorMaterial from '../../src/lib/materials/ParquetFloorMaterial.ts'
import {parquets} from '../../src/lib/materials/parquets.ts'
import PlankFloorMaterial from '../../src/lib/materials/PlankFloorMaterial.ts'
import {createBoards, createJoinery, siennaFloorboards, woodFinishes} from '../../src/lib/materials/woods.ts'

const disposing = (materials: ReadonlyArray<{dispose: () => void}>, check: () => void) => {
  try {
    check()
  } finally {
    for (const material of materials) {
      material.dispose()
    }
  }
}
test('every gallery wood with grain baked into its geometry shares one graph', () => {
  const baked = [woodFinishes.banquetTable, woodFinishes.hatchetHaft, woodFinishes.paintingBox, woodFinishes.palette, woodFinishes.knifeHandle, woodFinishes.hallOak, woodFinishes.entranceWalnut, woodFinishes.wainscotFrame, woodFinishes.wainscotFields].map(finish => new WoodMaterial(finish))
  disposing(baked, () => {
    for (const material of baked) {
      expect(material.colorNode).toBe(baked[0].colorNode)
      expect(material.customProgramCacheKey()).toBe(baked[0].customProgramCacheKey())
    }
    const names = new Set(baked.map(material => material.name))
    expect(names.size).toBe(baked.length)
  })
})
test('joinery, benches and the Lodge’s timber run along the mesh’s axes on graphs of their own kind', () => {
  const along = [createJoinery('x'), createJoinery('z', woodFinishes.oiledJoinery), new WoodMaterial(woodFinishes.lobbyBenches, {grain: 'x'})]
  const hewn = [new LodgeTimberMaterial, new LodgeTimberMaterial]
  const boards = [new LodgeWoodMaterial, new LodgeWoodMaterial]
  disposing([...along, ...hewn, ...boards], () => {
    for (const material of along) {
      expect(material.colorNode).toBe(along[0].colorNode)
    }
    expect(hewn[1].normalNode).toBe(hewn[0].normalNode)
    expect(hewn[0].normalNode).not.toBe(along[0].normalNode)
    expect(hewn[0].wood.axis.w).toBe(1)
    expect(boards[1].colorNode).toBe(boards[0].colorNode)
    expect(boards[0].wood.color.seam.getHex()).toBeGreaterThan(0)
  })
})
test('mirroring floors, matte floors and ceilings of boards all run the boards’ graph', () => {
  const mirrored = new PlankFloorMaterial(siennaFloorboards, true)
  const matte = new PlankFloorMaterial(lodgeFloorboards, false, lodgeFloorOil)
  const ceiling = createBoards(lodgeFloorboards, {roughness: 0.8})
  disposing([mirrored, matte, ceiling], () => {
    expect(matte.colorNode).toBe(mirrored.colorNode)
    expect(ceiling.colorNode).toBe(mirrored.colorNode)
    expect(mirrored.normalNode).not.toBe(matte.normalNode)
    expect(matte.normalNode).toBe(ceiling.normalNode)
    expect(mirrored.wood.joints.z).toBe(0)
  })
})
test('every parquet runs one graph, which the Forge’s floor only inlays its brass into', () => {
  const floors = Object.values(parquets).map(parquet => new ParquetFloorMaterial(parquet, true))
  const forge = new EndGrainMaterial(true)
  disposing([...floors, forge], () => {
    for (const floor of floors) {
      expect(floor.colorNode).toBe(floors[0].colorNode)
      expect(floor.normalNode).toBe(floors[0].normalNode)
    }
    expect(forge.colorNode).not.toBe(floors[0].colorNode)
    // Its blocks stand on end, laid from the middle of the hall.
    expect(forge.wood.pattern.y).toBe(1)
    expect(forge.wood.pattern.z).not.toBe(0)
  })
})
test('frame woods without carving or shade of their own share one graph, whatever their timber and finish', () => {
  const plain = [new FrameWoodMaterial({timber: walnut}), new FrameWoodMaterial({
    timber: {
      ...oak,
      color: oak.color.stained(0xDD_CC_BB),
    },
    gloss: 0.4,
    grime: 0.7,
    relief: 8,
    scale: 0.6,
  })]
  const carved = new FrameWoodMaterial({
    timber: walnut,
    carving: () => float(0.001),
  })
  disposing([...plain, carved], () => {
    expect(plain[1].colorNode).toBe(plain[0].colorNode)
    expect(plain[1].customProgramCacheKey()).toBe(plain[0].customProgramCacheKey())
    expect(carved.normalNode).not.toBe(plain[0].normalNode)
    expect(plain[1].wood.surface.y).toBe(0.4)
    expect(plain[1].wood.surface.w).toBe(0.6)
    for (const {envMap, envMapIntensity} of plain) {
      expect(envMap).not.toBeNull()
      expect(envMapIntensity).toBe(0.7)
    }
    // Frames take their defaults where the finish leaves them out.
    expect(plain[0].wood.features.w).toBe(0.4)
  })
})
