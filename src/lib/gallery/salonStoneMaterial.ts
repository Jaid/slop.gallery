import type {Material} from 'three/webgpu'

import {createStone} from '#src/stones/index.ts'

import {salonStone} from './salonStone.ts'

let material: Material | undefined

/** The one material of the stone this game’s seed rolled for the Salon, see `salonStone`, built when first asked for and kept for the page’s life: the Salon’s sculpture, its socket and Moonfall’s strange rocks share it and so its pipelines, which whichever of them comes first compiles for the others. */
export default function salonStoneMaterial() {
  material ??= createStone(salonStone)
  return material
}
