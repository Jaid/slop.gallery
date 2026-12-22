import type {EyeArrival} from '#src/eye_arrivals/index.ts'

import {rolledEyeArrival} from '#src/eye_arrivals/choice.ts'
import {eyeArrivals} from '#src/eye_arrivals/index.ts'
import {forcedEyeArrival} from '#src/eye_arrivals/lib/forcedEyeArrival.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'

const Arrival = eyeArrivals[rolledEyeArrival(environmentSeed, forcedEyeArrival)]
/** the way the curator’s eye comes out of every work of this game and goes back into it, as its seed rolled it, the only one made; its sound follows it */
const eyeArrival: EyeArrival = new Arrival

export default eyeArrival
