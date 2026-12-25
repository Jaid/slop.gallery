import WoodMaterial, {adzeMarks, dryingChecks, layerMarks} from 'wood-materials'

import {woodFinishes} from './woods.ts'

/** the scoops of the adze that squared the timber, which has cracked open along its fibers since */
const hewn = layerMarks(adzeMarks(), dryingChecks({chance: 0.45}))

/**
 * Dark, oil-stained hand-hewn timber for beams, mantel, furniture frames and the joinery around doors and walls, a finish of the shared wood.
 *
 * The grain is solid and mapped in each mesh’s own frame along the horizontal axis that lies in the face, so it turns with rotated furniture: pieces built along x read along x, faces turned toward x read along z.
 */
export default class LodgeTimberMaterial extends WoodMaterial {
  constructor() {
    super(woodFinishes.lodgeTimber, {
      grain: 'level',
      marks: hewn,
    })
  }
}
