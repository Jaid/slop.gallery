import type {Field} from './base/PhasedRing.ts'
import type {F, V2, V4} from './lib/patterns.ts'

import {cos, exp, float, floor, fract, hash, min, mix, mod, sin, smoothstep, step, vec2, vec3, vec4} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, spectral, spun, twinkle} from './lib/patterns.ts'
import {bell, circle, turn} from './lib/ringNodes.ts'

const facets = 40
/** The facets of a cut stone bent into a ring, `v` from −1 to 1 across it: a crown of kites, two rows of triangles and a girdle. Tells the fixed numbers of the facet the point lies on and how near its edge that is. */
const cut = (v: F, turned: F) => {
  const row = floor(v.mul(2.5).add(10))
  const lane = fract(v.mul(2.5).add(10))
  const column = turned.mul(facets).add(row.mul(0.5))
  const cell = fract(column).sub(0.5)
  const slanted = cell.abs().mul(2).sub(lane)
  const side = step(0, slanted).mul(cell.sign())
  const id = mod(floor(column.add(side.mul(0.5)).mul(2)), facets * 2).add(row.mul(211)).add(side.mul(7)).add(500)
  return {
    edge: min(slanted.abs().mul(0.5), min(lane, lane.oneMinus()).mul(0.5)),
    own: (salt: number) => hash(id.mul(17).add(salt * 4099)),
  }
}
/** The spark a facet throws at you now, by its own numbers. */
const fired = (angle: F, clock: F, own: (salt: number) => F) => {
  const tilt = vec2(own(1), own(2)).sub(0.5)
  const beam = tilt.dot(circle(clock.mul(3.1).add(own(3).mul(2)), 1)).mul(2.4).add(tilt.dot(circle(angle, 2.4)))
  const fire = fract(beam.mul(1.3).add(own(4)))
  return {
    color: spectral(fire.sub(0.24).mul(1.9)),
    hit: bell(fire.sub(0.5), 0.13),
    white: bell(fire.sub(0.5), 0.045),
  }
}
/** A splinter of cut stone: a long kite with a ridge, whose two faces throw sparks. Its `look`: its hue, its turn, how it flashes and how slim it is. */
const splinter = (q: V2, look: V4) => {
  const own = spun(q, look.y.mul(turn))
  const wide = own.x.abs().div(look.w.max(0.12)).add(own.y.abs())
  const inside = smoothstep(1, 0.86, wide)
  const face = step(0, own.x)
  const lit = mix(look.z, look.z.oneMinus(), face)
  const color = spectral(fract(look.x.add(face.mul(0.21))))
  return {
    cover: inside.mul(0.32),
    light: color.mul(lit.pow(2).mul(1.5).add(0.08)).add(vec3(lit.pow(7).mul(2.2).add(bell(own.x, 0.05).mul(0.35)).add(bell(wide.sub(0.93), 0.07).mul(0.3)))).mul(inside),
  }
}

export default class CullinanRing extends PhasedRing {
  protected override readonly beyond = 0.45
  readonly description = 'Named after the biggest diamond ever found, which was cut into a hundred stones. The ring cleaves along its facets. Each piece tumbles out into the room still throwing fire and splits, and the slivers burn away as short streaks of pure color.'
  override readonly grains = [this.swarm(1500, mote => {
    const {age, clock, front, roll, share, wane} = mote
    const free = wane.sub(roll(1).mul(0.42)).max(0)
    const flown = exp(free.mul(-3.2)).oneMinus()
    const tumbling = clock.mul(roll(6).mul(9).add(5)).add(roll(7).mul(9))
    const loose = smoothstep(0, 0.03, free)
    return {
      at: around(share.mul(turn).add(roll(3).sub(0.5).mul(flown).mul(0.34)), front.add(roll(2).sub(0.65).mul(0.3)).add(flown.mul(roll(4).mul(0.62).add(0.1))), roll(5).sub(0.5).mul(0.9).mul(flown)),
      light: vec3(1.15).mul(loose).mul(smoothstep(0.56, 0.3, free)).mul(smoothstep(0, 0.1, age)),
      look: vec4(roll(8).add(tumbling.mul(0.05)), roll(9).add(free.mul(roll(10).sub(0.5)).mul(1.6)), sin(tumbling).mul(0.5).add(0.5), cos(tumbling.mul(0.7)).abs().mul(0.5).add(0.14)),
      size: roll(11).pow(1.6).mul(0.034).add(0.017).mul(smoothstep(0.62, 0.12, free)),
      solid: loose.mul(smoothstep(0.5, 0.2, free)),
    }
  }, splinter), this.swarm(5200, mote => {
    const {clock, front, roll, share, wane} = mote
    const angle = share.mul(turn)
    const free = wane.sub(roll(1).mul(0.42).add(0.14)).max(0)
    const flown = exp(free.mul(-2.6)).oneMinus()
    return {
      at: around(angle.add(roll(3).sub(0.5).mul(flown).mul(0.5)), front.add(roll(2).mul(0.4)).add(flown.mul(roll(4).mul(0.7).add(0.1))), roll(5).sub(0.5).mul(1.2).mul(flown)),
      light: spectral(roll(6)).mul(twinkle(clock, roll(7), 26, 4).mul(2.6).add(0.4)).mul(smoothstep(0, 0.05, free)).mul(smoothstep(0.42, 0.06, free)),
      size: 0.0088,
      streak: around(angle, exp(free.mul(-5)).mul(0.075), 0),
    }
  })]
  readonly id = 'cullinan'
  override readonly lifetime = 1.3
  readonly title = 'Cullinan'
  protected override readonly waning = 0.38

  protected override draw({across, age, angle, clock, rim, swirl, wane}: Field) {
    const half = float(0.2).mul(smoothstep(0, 0.1, age)).max(0.01)
    // The point across the stone, from −1 to 1, which turns slowly.
    const v = across.add(half.mul(0.3)).div(half)
    const {edge, own} = cut(v, angle.div(turn).add(2).sub(age.mul(0.055)))
    const {color, hit, white} = fired(angle, clock, own)
    // Light runs along the edges of each facet before it breaks loose.
    const goes = own(5).mul(0.42)
    const whole = step(wane, goes.add(0.02))
    const strain = smoothstep(goes.sub(0.22), goes, wane)
    const left = smoothstep(1.02, 0.96, v.abs()).mul(whole)
    const body = mix(swirl.mul(0.05), rim.mul(0.22), own(6).pow(2))
    return {
      cover: left.mul(0.8),
      light: color.mul(hit.mul(2.2)).add(vec3(white.mul(4.2))).add(body).add(rim.mul(bell(edge, strain.mul(0.03).add(0.016)).mul(strain.mul(2.4).add(0.5)))).mul(left),
    }
  }
}
