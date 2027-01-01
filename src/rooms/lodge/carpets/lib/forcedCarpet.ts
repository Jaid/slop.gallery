import type {CarpetId} from './carpetIds.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {carpetIds, isCarpetId} from './carpetIds.ts'

const carpetSchema = optis({
  defaults: {carpet: ''},
  normalizations: {
    carpet(value: unknown): CarpetId | '' {
      return isCarpetId(value) ? value : ''
    },
  },
})

/** Read the `?carpet`, the id of the carpet lying in front of the Lodge’s fire, for looking at any of them in any game; empty for none or an id no carpet has. */
export function readCarpet(input: URL | string = typeof location === 'undefined' ? '' : location.href): CarpetId | '' {
  return readPermalink(input, {schema: carpetSchema}).carpet
}

/** the id of the carpet on the Lodge’s floor, read once at startup: the one `?carpet` names or else the first there is */
export const lodgeCarpetId: CarpetId = readCarpet() || carpetIds[0]
