import type {InhalationId} from '#src/inhalations/choice.ts'
import type {FusionOptions} from './capturePortal.ts'

import {inhalationIds} from '#src/inhalations/choice.ts'
import {sampleRate, scoreWindow} from '#src/lib/audio/inhalation/choice.ts'
import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'

import {ingredientCount, portalAppearance, portalHelp} from './capturePortal.ts'

export const designs = inhalationIds.join(', ')
export const inhalationHelp = `  --ingredients <2|3|4>          fusion timing only, never shown. Three ingredients give the longer inhalation. Default: 2
${portalHelp('inhalation')}`

export type InhalationOptions = FusionOptions & {inhalation: InhalationId}

export function inhalationSetup(options: Omit<InhalationOptions, 'inhalation'> & {inhalation: string}) {
  const inhalation = inhalationIds.find(id => id === options.inhalation)
  if (!inhalation) {
    throw new Error(`Unknown inhalation “${options.inhalation}”. Inhalations: ${designs}.`)
  }
  const ingredients = ingredientCount(options)
  const {length} = scoreWindow(fusionTimingFor(ingredients))
  return {
    natural: length / sampleRate,
    appearance: {
      ...portalAppearance(options),
      inhalation,
      ingredients,
    },
  }
}
