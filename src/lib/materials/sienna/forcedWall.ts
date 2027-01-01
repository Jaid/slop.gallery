import type {SiennaWallId} from './wallIds.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {isSiennaWallId} from './wallIds.ts'

const wallSchema = optis({
  defaults: {sienna_wall: ''},
  normalizations: {
    sienna_wall(value: unknown): SiennaWallId | '' {
      return isSiennaWallId(value) ? value : ''
    },
  },
})

/** Read the `?sienna_wall`, the id of the proposal the Sienna’s walls are finished with; empty for the original damask, like for an id no proposal has. */
export function readSiennaWall(input: URL | string = typeof location === 'undefined' ? '' : location.href): SiennaWallId | '' {
  return readPermalink(input, {schema: wallSchema}).sienna_wall
}

/** the id of the proposal `?sienna_wall` puts on the Sienna’s walls, read once at startup, or empty */
export const forcedSiennaWall = readSiennaWall()
