import type {WoodGraph} from 'wood-materials'

import {max, mx_noise_float, normalGeometry, positionGeometry, select, vec3} from 'three/tsl'
import WoodMaterial, {axisGrain, createWoodGraph} from 'wood-materials'

import {visibleDetail} from './filters.ts'
import {woodFinishes} from './woods.ts'

/** The hewn timber’s graph: the shared wood along whichever horizontal axis lies in the face, with shallow adze facets rippling along every piece. */
function createHewnGraph(): WoodGraph {
  const p = positionGeometry
  const n = normalGeometry
  const along = select(n.x.abs().greaterThan(n.z.abs()), p.z, p.x)
  const across = select(n.x.abs().greaterThan(n.z.abs()), p.x, p.z)
  // Adze facets: broad, shallow scoops along the piece, which flatten before they could shimmer.
  const footprint = max(along.fwidth(), p.y.fwidth())
  const phase = along.div(0.11).add(mx_noise_float(vec3(along.mul(2), p.y.mul(2), across.mul(2))).mul(1.4))
  return createWoodGraph(axisGrain(), {
    relief: phase.sin().mul(0.0015).mul(visibleDetail(footprint, 0.05)),
  })
}
let shared: WoodGraph | undefined

/**
 * Dark, oil-stained hand-hewn timber for beams, mantel, furniture frames and the joinery around doors and walls, a finish of the shared wood.
 *
 * The grain is solid and mapped in each mesh’s own frame along the horizontal axis that lies in the face, so it turns with rotated furniture: pieces built along x read along x, faces turned toward x read along z.
 */
export default class LodgeTimberMaterial extends WoodMaterial {
  constructor() {
    shared ??= createHewnGraph()
    super(woodFinishes.lodgeTimber, {
      grain: 'level',
      graph: shared,
    })
  }
}
