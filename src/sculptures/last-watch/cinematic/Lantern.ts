import {DEGREES_TO_RADIANS as degrees} from 'math'

import {circle, curve, samples} from '../../lib/sections.ts'
import Lantern, {bays} from '../Lantern.ts'
import {at} from '../Tower.ts'

const {abs, cos, PI, sin} = Math
/** a knob from its root in the stone to its crown: how far it stands out and its radius */
const knob = [[-0.006, 0], [-0.006, 0.018], [0.003, 0.019], [0.011, 0.0145], [0.0155, 0.0065], [0.0165, 0]]
/** the edge of the gallery’s floor */
const edge = {
  height: 3.552,
  radius: 0.704,
}
/** The plait on the edge of the roof. Any wider or thicker, its strands would cut into each other. */
const plait = {
  /** how far a strand swings in and out */
  depth: 0.0105,
  height: 4.437,
  radius: 0.546,
  /** how far it swings up and down */
  rise: 0.019,
  /** how many times it runs around the roof until it is back at its start */
  rounds: 3,
  /** How often it swings on all rounds together. A multiple of the rounds would make three strands of it. */
  swings: 61,
  thick: 0.0066,
  wide: 0.011,
}
const cable = {
  /** grooves between its three strands on the way around */
  grooves: 150,
  height: 4.479,
  radius: 0.541,
}
/** the ring of stone both are carved from, cut across: height and radius */
const bed = [[4.43, 0.47], [4.422, 0.542], [4.47, 0.542], [4.482, 0.535], [4.474, 0.47]]

/** The same lantern, with knobs around its gallery and a plait beneath a cable around its roof. */
export default class extends Lantern {
  bed() {
    const {carving} = this.mesh
    const section = curve(bed, carving.detail, {closed: true})
    carving.weave(circle(40 * carving.detail, turn => section.map(([height, radius]) => at(height, radius, turn / degrees))), {periodic: true})
  }

  cable() {
    const {carving} = this.mesh
    const {grooves, height, radius} = cable
    carving.weave(circle(grooves * 2 * carving.detail, turn => circle(6 * carving.detail, around => {
      const thick = 0.0082 + 0.0034 * abs(cos((3 * around - grooves * turn) / 2)) ** 0.7
      return at(height + thick * sin(around), radius - thick * cos(around), turn / degrees)
    })), {periodic: true})
  }

  override gallery() {
    super.gallery()
    this.knobs()
  }

  /** One above every bracket and one in between. */
  knobs() {
    const {carving} = this.mesh
    for (let i = 0; i < 2 * bays; i++) {
      carving.weave(curve(knob, carving.detail).map(([out, radius]) => circle(radius ? 8 * carving.detail : 1, around => {
        return at(edge.height + radius * sin(around), edge.radius + out, i * 180 / bays, radius * cos(around))
      })))
    }
  }

  /** It looks like three strands, but a single one crosses itself on every round. */
  plait() {
    const {carving} = this.mesh
    const {depth, height, radius, rise, rounds, swings, thick, wide} = plait
    const steps = 6 * carving.detail
    const count = swings * steps
    const turnAt = (i: number) => rounds * 360 * i / count
    const line = samples(count, i => {
      const swing = 2 * PI * i / steps
      return at(height + rise * sin(swing), radius + depth * sin(2 * swing), turnAt(i))
    })
    carving.weave(line.map((place, i) => {
      const along = line[(i + 1) % count].clone().sub(line.at(i - 1)!)
      const out = at(height, 1, turnAt(i)).sub(at(height, 0, 0))
      const across = along.clone().cross(out).normalize()
      const over = across.clone().cross(along).normalize()
      return circle(4 * carving.detail, around => place.clone().addScaledVector(across, wide * cos(around)).addScaledVector(over, thick * sin(around)))
    }), {periodic: true})
  }

  override roof() {
    super.roof()
    this.bed()
    this.plait()
    this.cable()
  }
}
