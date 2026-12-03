import type {banquetSettings} from '#src/lib/gallery/banquet.ts'
import type {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'

import fish from './fish.ts'
import flan from './flan.ts'
import pretzel from './pretzel.ts'
import sushi from './sushi.ts'

export type Setting = keyof typeof banquetSettings
/** The food built with the room. Props supplies the loose pumpkin. */
export const courses = {
  fish: {
    title: 'Roast bream with lemon',
    model: fish,
  },
  flan: {
    title: 'Crème caramel',
    model: flan,
  },
  pretzel: {
    title: 'Salt pretzel and radishes',
    model: pretzel,
  },
  pumpkin: undefined,
  sushi: {
    title: 'Nigiri and maki',
    model: sushi,
  },
} satisfies Record<Setting, {
  model: (detail: number) => CurioModel
  title: string
} | undefined>
