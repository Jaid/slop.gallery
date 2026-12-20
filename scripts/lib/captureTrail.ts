import type {TrailDesign} from '#src/lib/gallery/fusion/trails/choice.ts'
import type {FusionOptions} from './capturePortal.ts'
import type PortalRenderer from './PortalRenderer.ts'
import type {JSHandle} from 'puppeteer-core'

import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'
import {trailIds} from '#src/lib/gallery/fusion/trails/choice.ts'
import {trailWindow} from '#src/lib/gallery/fusion/trails/Trace.ts'

import {fusionOptions, ingredientCount, portalAppearance, portalHelp} from './capturePortal.ts'

export const designs = trailIds.join(', ')
const sources = ['both', 'work', 'orb'] as const
export type TrailSource = typeof sources[number]
export type TrailOptions = FusionOptions & {
  source?: TrailSource
  trail: TrailDesign
}
export type TrailInput = FusionOptions & {
  source?: string
  trail: string
}
export const trailOptions = {
  ...fusionOptions,
  source: {type: 'string'},
} as const
export const trailHelp = `  --source <both|work|orb>       both wakes or just the work’s or the glass orb’s, always without the objects. Default: both
  --ingredients <2|3|4>          fusion timing, not the number of trails. Default: 2
${portalHelp('trail')}`

export function trailSetup(options: TrailInput) {
  const trail = trailIds.find(id => id === options.trail)
  if (!trail) {
    throw new Error(`Unknown trail “${options.trail}”. Trails: ${designs}.`)
  }
  const source = sources.find(id => id === (options.source ?? 'both'))
  if (!source) {
    throw new Error(`--source must be one of: ${sources.join(', ')}.`)
  }
  const ingredients = ingredientCount(options)
  const {start, end} = trailWindow(fusionTimingFor(ingredients))
  return {
    natural: end - start,
    appearance: {
      ...portalAppearance(options),
      ingredients,
      source,
      trail,
    },
  }
}

/** The short Web Audio cue plays offline in the same private page as the take. */
export function trailAudio({ingredients, life}: {
  ingredients: number
  life: number
}, volume: number) {
  if (!volume) {
    return
  }
  return async (renderer: JSHandle<PortalRenderer>) => {
    const {channels, sampleRate, data} = await renderer.evaluate(async (_, count, seconds, gain) => {
      const {renderWhirl} = await import('./PortalRenderer.ts')
      return renderWhirl(count, seconds, gain)
    }, ingredients, life, volume)
    const bytes = Uint8Array.fromBase64(data)
    return {
      channels,
      sampleRate,
      samples: new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / Float32Array.BYTES_PER_ELEMENT),
    }
  }
}
