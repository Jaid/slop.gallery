import type {Boards} from './woods.ts'

import hsl from 'okhsl'
import {Material, NodeMaterial} from 'three/webgpu'

import lodge from '../gallery/lodge.ts'
import lodgeInterior from '../gallery/lodgeInterior/layout.ts'
import FieldstoneMaterial from './FieldstoneMaterial.ts'
import LeatherMaterial from './LeatherMaterial.ts'
import {lightIndoors} from './lights/index.ts'
import LodgeTimberMaterial from './LodgeTimberMaterial.ts'
import LogWallMaterial from './LogWallMaterial.ts'
import RugMaterial from './RugMaterial.ts'
import {boardTimber, createBoards} from './woods.ts'

/** Narrow tongue-and-groove boards between the beams, darkened by decades of wood smoke. */
const ceilingBoards: Boards = {
  layout: {
    axis: 'z',
    width: 0.14,
    length: [2.4, 4.2],
    bevel: 0.006,
    seam: 0.004,
    seed: 11,
    seamColor: hsl.integer(58, 37, 6),
  },
  timber: boardTimber('Smoked lodge boards', [hsl.integer(54, 41, 20), hsl.integer(60, 45, 35)], hsl.integer(53, 44, 13), 0.5),
}
/** Every surface of the Lodge interior but its floor (see `useLodgeFloor`), created once and disposed together. */
export default class LodgeMaterials {
  readonly ceiling = createBoards(ceilingBoards, {
    roughness: 0.8,
    reflections: 0.1,
    // Smoke has filled the grain, leaving the boards flat but for their joints.
    relief: 0,
  })
  readonly leather = new LeatherMaterial
  readonly logWall = new LogWallMaterial({floorY: lodge.floorY})
  readonly rug = new RugMaterial(lodgeInterior.rug.size)
  /** the firebox’s soot-blackened stone lining */
  readonly soot = new FieldstoneMaterial({brightness: 0.22})
  /** smoke has darkened the stone above the firebox opening */
  readonly stone = new FieldstoneMaterial({soot: [lodge.center[0], lodge.floorY + lodgeInterior.fireplace.opening, lodge.center[1] + lodgeInterior.fireplace.front]})
  readonly timber = new LodgeTimberMaterial

  constructor() {
    // The Lodge is underground, out of reach of the gallery’s sun.
    for (const material of this.all()) {
      if (material instanceof NodeMaterial) {
        lightIndoors(material)
      }
    }
  }

  dispose() {
    for (const material of this.all()) {
      material.dispose()
    }
  }

  private all() {
    return Object.values(this).flat().filter(value => value instanceof Material)
  }
}
