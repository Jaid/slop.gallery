import {randomOrbs} from '#src/orbs/index.ts'

import {environmentRandom, isDefaultSeed} from '../environmentSeed.ts'
import {vesperOrbPedestals} from './vesper.ts'

/** One orb for each of the Vesper’s pedestals, never two of a kind: the first of the catalog in its order for the default environment, otherwise as many as there are pedestals, drawn and shuffled by seed. */
export function vesperOrbs(seed: number) {
  const orbs = isDefaultSeed(seed) ? randomOrbs : environmentRandom(seed).makeChild(['vesper', 'orbs']).shuffle(randomOrbs)
  return orbs.slice(0, vesperOrbPedestals.length)
}
