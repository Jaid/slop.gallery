import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {atan, cos, float, floor, fract, hash, mix, sin, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, coasted, settling, turn} from './lib/ringNodes.ts'

/** how many arcs the ring is broken into, how many blocks of noise fit round it and how many times a second the signal jumps */
const arcs = 28
const blocks = 64
const rate = 30
/** how tall the bands are that tear sideways across the screen, in radii of the disc */
const band = 0.07

/** A ring of corrupted signal: broken into arcs that jump in and out by whole steps and drop out, split into red, green and blue, torn sideways in bands across the screen, with blocks of noise and scanlines flickering 30 times a second. */
export default class GlitchRing extends PortalRing {
  readonly description = 'A ring of corrupted signal: broken into 28 arcs that jump in and out by whole steps and drop out now and then, split into red, green and blue and torn sideways in bands across the screen, with blocks of noise flaring round it and scanlines across it, flickering 30 times a second.'
  readonly id = 'glitch'
  readonly lifetime = 0.9
  readonly title = 'Glitch'

  glow(inputs: RingInputs) {
    const {age, angle, clock, rho, rim, speed, strength} = inputs
    // The next shockwave taking over, the signal cuts out: ever more of its arcs drop out until none is left.
    const ending = this.ending(inputs)
    const front = coasted(age, speed, settling).add(1)
    const tick = floor(clock.mul(rate))
    // Now and then a band across the screen, which the quad faces, slides sideways.
    const height = rho.mul(sin(angle))
    const row = floor(height.div(band)).add(400).add(tick.mul(1000))
    const tear = step(0.78, hash(row)).mul(hash(row.add(600_000)).sub(0.5).mul(0.32))
    const torn = vec2(rho.mul(cos(angle)).add(tear), height)
    const distance = torn.length()
    const round = fract(atan(torn.y, torn.x).div(turn))
    const arc = floor(round.mul(arcs))
    const roll = (salt: number) => hash(arc.add(tick.mul(arcs)).add(salt * 7919))
    // Now and then an arc jumps out or in by whole steps, or drops out.
    const jump = floor(roll(1).sub(0.5).mul(8)).mul(0.025).mul(step(0.6, roll(2)))
    const shown = step(ending.mul(0.88).add(0.12), roll(3))
    const across = distance.sub(front).sub(jump)
    const split = roll(4).mul(0.035).add(0.012)
    const line = (offset: Node<'float'>) => bell(offset, 0.013).mul(3.2).add(bell(offset, 0.045).mul(0.6))
    const signal = vec3(line(across.add(split)), line(across), line(across.sub(split))).mul(mix(vec3(1), rim, 0.35)).mul(shown)
    // blocks of noise round it
    const block = floor(round.mul(blocks)).add(floor(distance.sub(front).div(0.04)).add(64).mul(blocks)).add(tick.mul(blocks * 160))
    const noise = step(0.94, hash(block)).mul(bell(distance.sub(front), 0.18)).mul(2.4).mul(float(1).sub(ending))
    // scanlines across the screen
    const scan = sin(height.mul(260)).mul(0.18).add(0.82)
    const flicker = hash(tick.add(1_000_003)).mul(0.4).add(0.6)
    return signal.add(mix(rim, vec3(1), 0.5).mul(noise)).mul(scan).mul(flicker).mul(this.left(inputs, 0.45)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
