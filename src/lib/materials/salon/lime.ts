import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from '../antechamber/mineral.ts'
import pixelField from '../pixelFields/index.ts'

/** The Antechamber’s finely ground lime, which the Salon’s walls and its painted dado are made of too. */
export const lime = () => pixelField('mineral', {
  width: size,
  height: size,
  blank: [128, 128, 128, 128],
  anisotropy: graphicsProfile.surfaceAnisotropy,
})
