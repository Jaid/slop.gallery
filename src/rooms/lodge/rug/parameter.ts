import optis from 'optis'
import readPermalink from 'read-permalink'

/** In order from the smallest repair to the freest interpretation. No drawing or shader code in the page’s query readers. */
export const lodgeRugIds = ['repair', 'selvage', 'fireweed', 'stag', 'koi'] as const
export type LodgeRugId = typeof lodgeRugIds[number]
const defaultRug = 'fireweed'
const schema = optis({
  defaults: {
    lodge_rug: defaultRug,
  },
  normalizations: {
    lodge_rug(value: unknown): LodgeRugId {
      return lodgeRugIds.find(id => id === value) ?? defaultRug
    },
  },
})

export function readLodgeRug(input: URL | string = typeof location === 'undefined' ? '' : location.href): LodgeRugId {
  return readPermalink(input, {schema}).lodge_rug
}
