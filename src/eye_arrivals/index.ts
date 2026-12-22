import type EyeArrival from './base/EyeArrival.ts'
import type {EyeArrivalId} from './choice.ts'

import Canvas from './Canvas.ts'
import Eyelid from './Eyelid.ts'
import Liquid from './Liquid.ts'
import Periscope from './Periscope.ts'
import Whirlpool from './Whirlpool.ts'

/** Constructors only: the game makes just the arrival its environment picked, and visuals with what that one needs. */
export const eyeArrivals = {
  liquid: Liquid,
  canvas: Canvas,
  periscope: Periscope,
  whirlpool: Whirlpool,
  eyelid: Eyelid,
} satisfies Record<EyeArrivalId, new () => EyeArrival>

export {type default as EyeArrival} from './base/EyeArrival.ts'
