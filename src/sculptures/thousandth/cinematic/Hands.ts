import type {Relief} from '../../lib/Cage.ts'
import type {Joint} from '../digits.ts'

import Hands from '../Hands.ts'
import {bell} from '../places.ts'
import Nails from './Nails.ts'

/** the same hands with nails, creases over the joints of the fingers and the dimples a child has instead of knuckles */
export default class extends Hands {
  protected override relief(fingers: ReadonlyArray<ReadonlyArray<Joint>>): Relief {
    const nails = new Nails(fingers)
    const dimples = fingers.slice(0, 4).map(([{along, back, half, point}]) => ({
      half,
      middle: point.clone().addScaledVector(along, -1.9 * half).addScaledVector(back, half),
    }))
    return {
      at: place => nails.at(place) - dimples.reduce((sum, {half, middle}) => sum + 0.2 * half * bell(place.distanceTo(middle), 0.75 * half), 0),
      grain: place => nails.grain(place),
    }
  }
}
