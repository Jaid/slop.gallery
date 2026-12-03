import type {CanvasMaterialId} from './canvasMaterialIds.ts'

import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'

export type CanvasMaterialChoice = CanvasMaterialId | readonly [CanvasMaterialId, ...Array<CanvasMaterialId>]

/** An ingredient contributes one finish for the whole game. Seed 0 takes the first, as it does for frames. */
export function pickCanvasMaterial(seed: number, choice: CanvasMaterialChoice): CanvasMaterialId {
  if (typeof choice === 'string') {
    return choice
  }
  return isDefaultSeed(seed) ? choice[0] : environmentRandom(seed).makeChild(['canvas-material', ...choice]).rollItem(choice)
}
