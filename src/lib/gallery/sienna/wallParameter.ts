import optis from 'optis'
import readPermalink from 'read-permalink'

/** The Sienna’s five wall studies and the original paper for comparison. */
export const siennaWalls = ['fold', 'brocade', 'cordoba', 'aviary', 'pelagic', 'original'] as const
export type SiennaWall = typeof siennaWalls[number]

const schema = optis({
  normalizations: {
    sienna_wall(value: unknown): SiennaWall | undefined {
      return siennaWalls.find(id => id === value)
    },
  },
})

/** A wall finish for the Sienna and its vestibule, independent of the seed. */
export function readSiennaWall(input: URL | string = typeof location === 'undefined' ? '' : location.href) {
  return readPermalink(input, {schema}).sienna_wall
}
