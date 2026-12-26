import type {Field} from './base/PhasedRing.ts'
import type {F, V2, V3} from './lib/patterns.ts'
import type {Size} from './lib/ringNodes.ts'

import {atan, float, floor, fract, hash, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {shifted} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** how many times a second the signal jumps */
const rate = 30
/** The point torn sideways, in bands across the screen that jump with every tick. */
const torn = (p: V2, tick: F, {often, tall, wide}: {
  often: number
  tall: number
  wide: Size
}): V2 => {
  const row = floor(p.y.div(tall)).add(400).add(tick.mul(1000))
  return vec2(p.x.add(step(1 - often, hash(row)).mul(hash(row.add(600_000)).sub(0.5).mul(wide))), p.y)
}
/** Three hair-thin lines beside one another, in a faint glow. */
const trace = (offset: F) => [-0.024, 0, 0.024].map((lane, index) => bell(offset.sub(lane), 0.0052).mul(index === 1 ? 2.6 : 1.1)).reduce((sum, next) => sum.add(next)).add(bell(offset, 0.05).mul(0.3))

export default class SignalLossRing extends PhasedRing {
  protected override readonly beyond = 0.75
  readonly description = 'A ring of corrupted signal. Its three hair-thin lines are broken into arcs of every length, split into red, green and blue and torn sideways in bands, with older copies of itself echoing further out. The blocks that drop out get bigger and bigger until the last few snap shut.'
  protected override readonly hush = 0.6
  readonly id = 'signal-loss'
  override readonly lifetime = 1.25
  readonly title = 'Signal Loss'
  protected override readonly waning = 0.44

  protected override draw({clock, front, p, rho, rim, speed, age, swirl, wane}: Field) {
    const tick = floor(clock.mul(rate))
    const at = torn(torn(p, tick, {
      often: 0.2,
      tall: 0.085,
      wide: wane.mul(0.5).add(0.26),
    }), tick.add(7), {
      often: 0.16,
      tall: 0.021,
      wide: 0.12,
    })
    const far = at.length()
    const round = fract(atan(at.y, at.x).div(turn))
    let light: V3 = vec3(0)
    // The ring now, and where it was a moment ago, twice, on a delay.
    for (const [echo, [late, bright]] of ([[0, 1], [0.075, 0.42], [0.16, 0.2]] as const).entries()) {
      const middle = echo ? this.frontAt(age.sub(late), {speed}).add(echo * 0.17) : front
      const long = [28, 9, 61][echo]
      const arc = floor(round.mul(long))
      const roll = (salt: number, slow = 1) => hash(arc.add(floor(tick.div(slow)).mul(long)).add(salt * 7919 + echo * 104_729))
      const jump = floor(roll(1).sub(0.5).mul(8)).mul(0.027).mul(step(0.62, roll(2)))
      const lit = step(wane.mul(0.34).add(0.1), roll(3, 2))
      const split = roll(4).mul(0.034).add(0.011)
      const across = far.sub(middle).sub(jump)
      const signal = vec3(trace(across.add(split)), trace(across), trace(across.sub(split)))
      light = light.add(signal.mul(mix(vec3(1), rim, 0.35)).mul(lit).mul(bright))
    }
    // Noise in blocks, coarse ones over fine ones.
    for (const [many, tall, share] of [[72, 0.05, 0.055], [220, 0.017, 0.07]] as const) {
      const block = floor(round.mul(many)).add(floor(far.sub(front).div(tall)).add(90).mul(many)).add(tick.mul(many * 180))
      const own = hash(block)
      const on = step(1 - share, own)
      const hue = hash(block.add(91_000))
      light = light.add(mix(mix(rim, swirl.mul(1.6), step(0.4, hue)), shifted(swirl, 0.9).mul(1.8), step(0.75, hue)).mul(on).mul(bell(far.sub(front), 0.2)).mul(1.25))
    }
    // It drops out in blocks, small ones first and then the big ones they are part of.
    let left: F = float(1)
    for (const [size, starts, most] of [[0.08, 0, 0.5], [0.16, 0.2, 0.7], [0.32, 0.42, 1.02]] as const) {
      const cell = floor(p.div(size).add(64))
      left = left.mul(step(smoothstep(starts, 1, wane).mul(most), hash(cell.x.add(cell.y.mul(257)).add(size * 9000))))
    }
    const scan = sin(p.y.mul(300)).mul(0.2).add(0.82)
    const flicker = hash(tick.add(1_000_003)).mul(0.35).add(0.7)
    return light.mul(scan).mul(flicker).mul(left).mul(smoothstep(0.99, 1.03, rho.max(far)))
  }
}
