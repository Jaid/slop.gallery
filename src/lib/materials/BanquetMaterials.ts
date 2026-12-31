import type {Wall} from '../placement/wallGeometry.ts'

import slopGallery from '#src/worlds/gallery/index.ts'

import {banquetWallPanels} from '../gallery/banquet.ts'
import {BoiserieTrimMaterial, BoiserieWallMaterial} from './boiserie/index.ts'

/**
 * The painted, gilded walls of the Banquet. The boiserie is laid out around each wall’s own doorways, so every wall gets its own surface and trim material; all are created once and disposed together.
 */
export default class BanquetMaterials {
  readonly walls: ReadonlyMap<string, {
    surface: BoiserieWallMaterial
    trim: BoiserieTrimMaterial
  }>

  constructor() {
    this.walls = new Map(slopGallery.walls.filter(wall => wall.room === 'banquet').map((wall, index) => {
      const {rails, upper} = banquetWallPanels(wall)
      return [wall.id, {
        surface: new BoiserieWallMaterial({
          panels: upper,
          rails,
          seed: index,
        }),
        trim: new BoiserieTrimMaterial({
          baseboardHeight: wall.baseboardHeight,
          baseboardCapHeight: wall.baseboardCapHeight,
          holes: wall.holes,
          wallHeight: wall.height,
        }),
      }] as const
    }))
  }

  dispose() {
    for (const {surface, trim} of this.walls.values()) {
      surface.dispose()
      trim.dispose()
    }
  }

  /** the material of a wall’s painted face, or nothing for walls outside the Banquet */
  surface(wall: Wall) {
    return this.walls.get(wall.id)?.surface
  }

  /** the material of a wall’s baseboard, doorway surrounds and cornice, or nothing for walls outside the Banquet */
  trim(wall: Wall) {
    return this.walls.get(wall.id)?.trim
  }
}
