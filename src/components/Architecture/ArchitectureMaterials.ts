import type {Wall} from '#src/lib/gallery.ts'
import type {LiningFor} from '#src/lib/gallery/openingReveals.ts'
import type {SiennaWallId} from '#src/lib/materials/sienna/wallIds.ts'
import type {LiningFinish} from './linings.ts'
import type {Material, NodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'

import {corridorHallWallIds} from '#src/lib/gallery/corridorHall.ts'
import {hallwayFloors} from '#src/lib/gallery/hallway.ts'
import SpatolatoMaterial from '#src/lib/materials/antechamber/SpatolatoMaterial.ts'
import ArchitecturalPlasterMaterial from '#src/lib/materials/ArchitecturalPlasterMaterial.ts'
import BanquetMaterials from '#src/lib/materials/BanquetMaterials.ts'
import MadeOnDemand from '#src/lib/materials/base/MadeOnDemand.ts'
import {bastionStone} from '#src/lib/materials/bastion/index.ts'
import CastleStoneMaterial from '#src/lib/materials/CastleStoneMaterial.ts'
import ClawdsWallpaperMaterial from '#src/lib/materials/ClawdsWallpaperMaterial.ts'
import CorridorHallWallMaterial from '#src/lib/materials/CorridorHallWallMaterial.ts'
import DamaskWallpaperMaterial from '#src/lib/materials/DamaskWallpaperMaterial.ts'
import ForgeMaterials from '#src/lib/materials/forge/ForgeMaterials.ts'
import FrescoMaterials from '#src/lib/materials/FrescoMaterials.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import CipollinoMaterial from '#src/lib/materials/lobby/CipollinoMaterial.ts'
import LodgeMaterials from '#src/lib/materials/LodgeMaterials.ts'
import LodgeWoodMaterial from '#src/lib/materials/LodgeWoodMaterial.ts'
import {calacatta, MarbleWallMaterial} from '#src/lib/materials/marble/index.ts'
import ShutteredConcreteMaterial from '#src/lib/materials/oculus/ShutteredConcreteMaterial.ts'
import {forcedSiennaWall} from '#src/lib/materials/sienna/forcedWall.ts'
import {createSiennaWall} from '#src/lib/materials/sienna/index.ts'
import WaterleafMaterial from '#src/lib/materials/vesper/WaterleafMaterial.ts'
import WoodLiningMaterial from '#src/lib/materials/WoodLiningMaterial.ts'
import {createJoinery, woodFinishes} from '#src/lib/materials/woods.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'
import orrery from '#src/rooms/moonfall/orrery/index.ts'
import slopGallery from '#src/worlds/gallery/index.ts'

import liningOf from './linings.ts'

/** the long walls of the Corridor’s hall, wainscoted and plastered between its frames */
const corridorHallWalls = new Set<string>(corridorHallWallIds)

/**
 * The materials of the gallery’s walls and of the rooms that share them, which need nothing but themselves: each is made the first time a wall or a room asks for it, so the rooms out of the world’s reach never make theirs. Released together.
 */
export default class ArchitectureMaterials extends MadeOnDemand {
  /** What lines each opening instead of the finishes of the wall and its trim. */
  readonly lining: LiningFor = (wall, hole, trim) => {
    const finish = hole.name && liningOf(wall.id, hole.name)
    if (finish) {
      const resolve = (name: LiningFinish) => (name === 'trim' ? trim : this[name])
      const {edge} = finish
      return {
        material: resolve(finish.material),
        edge: edge && edge !== 'casing' ? {
          material: resolve(edge.material),
          share: edge.share,
        } : edge,
      }
    }
    // The other openings in the Forge keep the enameled iron of their casings.
    return wall.room === 'forge' ? {material: this.forge.frame} : undefined
  }

  /** `siennaFinish` is the proposal the Sienna’s walls are finished with, or empty for their original damask. */
  constructor(private readonly siennaFinish: SiennaWallId | '' = forcedSiennaWall) {
    super()
  }

  /** the Antechamber’s spatolato and the moldings run in it, laid out along each of its walls */
  get antechamber(): NodeMaterial {
    return this.once('antechamber', () => new SpatolatoMaterial(slopGallery.walls))
  }

  /** the Banquet’s gilt boiserie, laid out around each wall’s doorways, for its walls’ surfaces and trim */
  get banquet() {
    return this.once('banquet', () => new BanquetMaterials)
  }

  /** The cut of marble used in the Banquet’s surrounds, veined through the wall. */
  get calacatta() {
    return this.once('calacatta', () => new MarbleWallMaterial(calacatta, 17))
  }

  /** the castle stone of the Lodge, the Bastion with its western climb and the corridor, which run underground, beyond the reach of the sun */
  get castleStone(): NodeMaterial {
    return this.once('castleStone', () => lightIndoors(new CastleStoneMaterial(bastionStone(slopGallery.walls))))
  }

  /** Clawds, the upstairs hall’s daisy stickers, its rows laid out from the papered half-landing at the foot of the return flight */
  get clawds(): NodeMaterial {
    return this.once('clawds', () => new ClawdsWallpaperMaterial({floorY: hallwayFloors.landing.floorY}))
  }

  /** the walls of the Corridor’s long hall, its boards stained darker as a wainscot under lime plaster, which turn back into the plain board lining round its elbows */
  get corridorHallWall(): NodeMaterial {
    return this.once('corridorHallWall', () => lightIndoors(new CorridorHallWallMaterial))
  }

  /** the board lining of the corridor and its stairs, which see nothing but their own lanterns */
  get corridorWood(): NodeMaterial {
    return this.once('corridorWood', () => lightIndoors(new LodgeWoodMaterial))
  }

  get forge() {
    return this.once('forge', () => new ForgeMaterials)
  }

  /** The Sienna’s and the Hallway’s varnished walnut baseboards, reveals and cornices. */
  get joinery() {
    return this.once('joinery', () => createJoinery('x'))
  }

  /** the Lobby’s baseboards, cornice and reveals, of the dark verde antico that frames its marble panels */
  get lobbyTrim(): NodeMaterial {
    return this.once('lobbyTrim', () => new CipollinoMaterial('trim'))
  }

  /** the Lobby’s bookmatched panels of cipollino, which the north lunette of its vault continues */
  get lobbyWall(): NodeMaterial {
    return this.once('lobbyWall', () => new CipollinoMaterial('slabs'))
  }

  get lodge() {
    return this.once('lodge', () => new LodgeMaterials)
  }

  /** the board-cast concrete of the Oculus and the Exhibition, their walls showing the shuttering over saw-cut floors */
  get oculus(): NodeMaterial {
    return this.once('oculus', () => new ShutteredConcreteMaterial)
  }

  /** quiet celadon fields for the small works, set between the balcony’s stone piers, and round the arches into the Hallway up to the vault */
  get picturePlaster(): NodeMaterial {
    return this.once('picturePlaster', () => new ArchitecturalPlasterMaterial({
      baseColor: hsl.integer(162, 21, 74),
      roughness: 0.86,
      heavy: isHeavy,
    }))
  }

  /** the Salon’s walls, frescoed in Pompeian red over a black socle, their panels laid out around each wall’s openings */
  get salon() {
    return this.once('salon', () => new FrescoMaterials('salon'))
  }

  /** the Sienna’s damask above its dark wood, or the proposal `?sienna_wall` puts in its place */
  get siennaWall(): NodeMaterial {
    return this.once('siennaWall', () => (this.siennaFinish ? createSiennaWall(this.siennaFinish) : new DamaskWallpaperMaterial))
  }

  /** the Vesper’s gilded palm fans on green stucco, and its gilt beads */
  get vesperWall(): NodeMaterial {
    return this.once('vesperWall', () => new WaterleafMaterial)
  }

  /** The Sienna’s continuous walnut lining through to the Vesper and through to its vestibule. */
  get walnutLining() {
    return this.once('walnutLining', () => new WoodLiningMaterial(woodFinishes.joinery))
  }

  /** the reveal of the Lodge’s windows */
  get windowReveal(): NodeMaterial {
    return this.once('windowReveal', () => lightIndoors(new LodgeWoodMaterial))
  }

  /** What the wall’s face is surfaced with, or undefined for the plain plaster of the shared wall surfaces. */
  surface(wall: Wall): Material | undefined {
    switch (wall.room) {
      case 'moonfall': {
        return this.once('moonfallWalls', () => new orrery.Face)
      }
      case 'lodge': {
        return this.lodge.logWall
      }
      case 'corridor': {
        return corridorHallWalls.has(wall.id) ? this.corridorHallWall : undefined
      }
      case 'forge': {
        return wall.curveRadius ? this.forge.roundWall : this.forge.wall
      }
      case 'vesper': {
        return this.vesperWall
      }
      case 'lobby': {
        return wall.id.startsWith('lobby-upper_') ? this.picturePlaster : this.lobbyWall
      }
      case 'sienna': {
        return this.siennaWall
      }
      case 'antechamber': {
        return this.antechamber
      }
      case 'hallway': {
        return this.clawds
      }
      case 'salon': {
        return this.salon.surface(wall)
      }
      case 'banquet': {
        return this.banquet.surface(wall)
      }
      default: {
        return undefined
      }
    }
  }

  /** What the wall’s trim is made of, or undefined for the plain trim of the shared wall surfaces. */
  trim(wall: Wall): Material | undefined {
    switch (wall.room) {
      case 'moonfall': {
        return wall.id.startsWith('moonfall-stairs_') ? undefined : orrery.trim
      }
      case 'antechamber': {
        return this.antechamber
      }
      case 'vesper': {
        return this.joinery
      }
      case 'forge': {
        return this.forge.frame
      }
      case 'oculus':
      case 'exhibition': {
        return this.oculus
      }
      case 'bastion': {
        return this.castleStone
      }
      case 'lodge': {
        return this.lodge.timber
      }
      case 'corridor': {
        return this.corridorWood
      }
      case 'lobby': {
        return this.lobbyTrim
      }
      case 'sienna':
      case 'hallway': {
        return this.joinery
      }
      case 'banquet': {
        return this.banquet.trim(wall)
      }
      default: {
        return undefined
      }
    }
  }
}
