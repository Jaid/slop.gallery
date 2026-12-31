import {fusionPulse} from './timing.ts'

/** seconds after the strike by which the last stroke of paint has come off the hung work and circles with the others, see `Pigment` */
export const peeling = 0.75
/** seconds in which every stroke goes round a whole number of times, so the circling repeats without a seam */
export const circling = fusionPulse
