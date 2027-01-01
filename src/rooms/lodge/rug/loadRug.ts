import type {LodgeRugId} from './parameter.ts'
import type {BufferGeometry, NodeMaterial} from 'three/webgpu'

import {lightIndoors} from '#src/lib/materials/lights/index.ts'

/** Both owned by the furnishings. The local origin is the center of the rug at floor level. */
export type Rug = {
  geometry: () => BufferGeometry
  material: () => NodeMaterial
}

const studies = {
  repair: () => import('./repair.ts'),
  selvage: () => import('./selvage.ts'),
  fireweed: () => import('./fireweed.ts'),
  stag: () => import('./stag.ts'),
  koi: () => import('./koi.ts'),
}

export default async function loadRug(id: LodgeRugId): Promise<Rug> {
  const {default: rug} = await studies[id]()
  return {
    geometry: rug.geometry,
    material: () => lightIndoors(rug.material()),
  }
}
