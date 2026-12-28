import type {Relief} from '../../lib/Cage.ts'
import type {Joint} from '../digits.ts'
import type {Side} from '../Pose.ts'

import Legs from '../Legs.ts'
import {bell} from '../places.ts'
import {grown} from '../Pose.ts'
import Nails from './Nails.ts'

/** the same legs with the bones of their ankles, creases over the toes and nails */
export default class extends Legs {
  protected override relief(side: Side, toes: ReadonlyArray<ReadonlyArray<Joint>>): Relief {
    const nails = new Nails(toes)
    const {ahead, out, up} = this.axes(side)
    const ankle = this.mesh.pose.ankle(side)
    // The outer one sits lower and farther back.
    const bones = [[0.022, -0.012, -0.004], [-0.022, -0.004, 0.004]].map(([aside, along, high]) => ankle.clone().addScaledVector(out, aside * grown).addScaledVector(ahead, along * grown).addScaledVector(up, high * grown))
    return {
      at: place => nails.at(place) + bones.reduce((sum, bone) => sum + 0.0035 * grown * bell(place.distanceTo(bone), 0.0105 * grown), 0),
      grain: place => nails.grain(place),
    }
  }
}
