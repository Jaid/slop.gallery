import optis from 'optis'
import readPermalink from 'read-permalink'

/** The original paint vortex and the three ways an image can assemble out of the portal. Their order also names the shader’s branches. */
export const fusionTransitions = ['vortex', 'prism', 'ripple', 'scan'] as const
export type FusionTransition = typeof fusionTransitions[number]

const transitionSchema = optis({
  defaults: {
    fusion_transition: '',
  },
  normalizations: {
    fusion_transition(value: unknown): FusionTransition | '' {
      return fusionTransitions.find(id => id === value) ?? ''
    },
  },
})

/** Read the optional `?fusion_transition`, for comparing or filming a particular transition. Invalid IDs leave the roll alone. */
export function readFusionTransition(input: URL | string = typeof location === 'undefined' ? '' : location.href): FusionTransition | '' {
  return readPermalink(input, {schema: transitionSchema}).fusion_transition
}

/** One equally likely transition for a whole fusion, independent of the environment seed. */
export function rollFusionTransition(random = Math.random): FusionTransition {
  return fusionTransitions[Math.floor(random() * fusionTransitions.length)]
}

/** the transition requested for this page, if any */
export const forcedFusionTransition = readFusionTransition()
