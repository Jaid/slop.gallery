import type {SiennaWall} from '#src/lib/gallery/sienna/wallParameter.ts'
import type {NodeMaterial} from 'three/webgpu'

import {readSiennaWall} from '#src/lib/gallery/sienna/wallParameter.ts'

import DamaskWallpaperMaterial from '../DamaskWallpaperMaterial.ts'
import AviaryMaterial from './AviaryMaterial.ts'
import Brocade from './Brocade.ts'
import Cordovan from './Cordovan.ts'
import FoldedDamask from './FoldedDamask.ts'
import Pelagic from './Pelagic.ts'

/** Only the selected study builds a graph or requests its fields. */
export const finishes = {
  fold: FoldedDamask,
  brocade: Brocade,
  cordoba: Cordovan,
  aviary: AviaryMaterial,
  pelagic: Pelagic,
  original: DamaskWallpaperMaterial,
} satisfies Record<SiennaWall, new () => NodeMaterial>

export default function createSiennaWall(id = readSiennaWall() ?? 'fold') {
  const Finish = finishes[id]
  return new Finish
}
