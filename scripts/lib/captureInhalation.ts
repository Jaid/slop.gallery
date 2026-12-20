import type {InhalationId} from '#src/inhalations/choice.ts'
import type {PortalOptions} from './capturePortal.ts'

import {inhalationIds} from '#src/inhalations/choice.ts'
import {sampleRate, scoreWindow} from '#src/lib/audio/inhalation/choice.ts'
import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'

import {portalAppearance, portalHelp, portalOptions} from './capturePortal.ts'

export const designs = inhalationIds.join(', ')
export const inhalationOptions = {
  ...portalOptions,
  ingredients: {type: 'string'},
} as const
export const inhalationHelp = `  --ingredients <2|3|4>          fusion timing only, never shown. Three ingredients give the longer inhalation. Default: 2
${portalHelp('inhalation')}`

export type InhalationOptions = PortalOptions & {
  /** choose the fusion’s rhythm without drawing its ingredients */
  ingredients?: number | string
  inhalation: InhalationId
}

export function inhalationSetup(options: Omit<InhalationOptions, 'inhalation'> & {inhalation: string}) {
  const inhalation = inhalationIds.find(id => id === options.inhalation)
  if (!inhalation) {
    throw new Error(`Unknown inhalation “${options.inhalation}”. Inhalations: ${designs}.`)
  }
  const ingredients = Number(options.ingredients ?? 2)
  if (![2, 3, 4].includes(ingredients)) {
    throw new Error('--ingredients must be 2, 3 or 4.')
  }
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
