import WoodMaterial, {dryingChecks} from 'wood-materials'

import {lightIndoors} from './lights/index.ts'
import {woodFinishes} from './woods.ts'

/** The cracks that oak framed green tore open along its fibers as it dried, in the passages and the Corridor’s hall alike, so both run one shader. */
export const driedOpen = dryingChecks({
  chance: 0.6,
  width: 0.005,
})
let shared: WoodMaterial | undefined

/** The page’s one oak of the portals, saddles and handrails in the passages between the Bastion, the Lodge and the Sienna: for geometry with its grain baked in, lit only by indoor lights. It lives as long as the page: borrow it, never dispose it. */
export default function passageOak() {
  return shared ??= lightIndoors(new WoodMaterial(woodFinishes.passageFrames, {marks: driedOpen}))
}
