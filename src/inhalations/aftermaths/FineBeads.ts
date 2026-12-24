import type {Node, Vector3} from 'three/webgpu'

import {mix, sin, smoothstep, step, uv, varying, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Aftermath from '../base/Aftermath.ts'
import {carried} from '../lib/carried.ts'
import Channel, {behind, below, strikes} from '../lib/Channel.ts'
import {packed} from '../lib/packed.ts'

/** the pieces of the thread, the pearls it is pinched into and the grains those are made of, for each channel */
const links = 84
const pearls = 48
const grains = 1700
const each = links + pearls + grains
type Part = {
  along: number
  at: Vector3
  /** when it comes off, in shares of the aftermath */
  leaves: number
  /** a point in the unit ball: where a grain sits within its pearl */
  off: readonly [number, number, number]
  /** the radius of its pearl in meters, or for the thread how close the nearest one is */
  size: number
  to: Vector3
}
/** Everything a channel leaves behind. Like any thread of a liquid, it is pinched into large drops with small ones in between. */
function partsOf(channel: Channel, strike: number) {
  const salted = strike * 1000
  const pearl = Array.from({length: pearls}, (_, k) => {
    const large = k % 3 === 0
    const share = (k + 0.5 + (roll(salted + k, 1) - 0.5) * 0.5) / pearls
    return {
      share,
      size: large ? 0.021 + 0.013 * roll(salted + k, 2) : 0.007 + 0.008 * roll(salted + k, 2),
      // The small ones go first, and all of them sooner the farther they are from the ember.
      leaves: 0.15 + 0.4 * (share * 0.5 + 0.32 * roll(salted + k, 3) + (large ? 0.18 : 0)),
    }
  })
  const nearest = (share: number) => pearl.reduce((best, other) => (Math.abs(other.share - share) < Math.abs(best.share - share) ? other : best))
  return Array.from({length: each}, (_, n): Part => {
    if (n < links) {
      const along = (n + 0.5) / links
      return {
        along,
        at: channel.at(n / links),
        to: channel.at((n + 1) / links),
        size: Math.max(0, 1 - Math.abs(nearest(along).share - along) * pearls * 1.5),
        leaves: 0,
        off: [0, 0, 0],
      }
    }
    if (n < links + pearls) {
      const {leaves, share, size} = pearl[n - links]
      return {
        along: share,
        at: channel.at(share),
        to: channel.at(share),
        size,
        leaves,
        off: [0, 0, 0],
      }
    }
    const index = salted * 7 + n
    // Evenly along the thread, but the large pearls draw in more of it.
    const own = pearl[Math.floor(roll(index, 4) * pearls)]
    const {leaves, share, size} = roll(index, 5) < 0.55 ? pearl[Math.floor(roll(index, 6) * pearls / 3) * 3] : own
    const [up, around, far] = [roll(index, 7) * 2 - 1, roll(index, 8) * turn, Math.cbrt(roll(index, 9))]
    const flat = Math.sqrt(1 - up ** 2) * far
    return {
      along: share,
      at: channel.at(share + (roll(index, 10) - 0.5) * 1.4 / pearls),
      to: channel.at(share),
      size,
      // They peel off from the outside in.
      leaves: leaves + 0.17 * (1 - far) + 0.03 * roll(index, 11),
      off: [Math.cos(around) * flat, up * far, Math.sin(around) * flat],
    }
  })
}

/** Bead lightning. The last channels are pinched into strings of pearls, large ones with small ones in between, each a ball of hundreds of sparks. The pearls come apart grain by grain, from the outside in. The air draws the grains out into strands while they cool from white to the color of the storm. */
export default class FineBeads extends Aftermath {
  constructor() {
    super('fine-beads', strikes * each)
    const {aftermath, coast, material, rim, shown, tint} = this
    const [from, to, dice, off] = this.woven('part', () => {
      const bolts = Array.from({length: strikes}, (_, index) => new Channel(index))
      const parts = bolts.flatMap(partsOf)
      return i => {
        const {at, leaves, off: place, size, to: end} = parts[i]
        const {fromFloor, order} = bolts[Math.floor(i / each)]
        return [packed(at, Number(i % each >= links) + Number(i % each >= links + pearls)), packed(end, leaves), [order, size, roll(i, 12), Number(fromFloor)], [...place, roll(i, 13)]]
      }
    })
    const isPearl = step(from.w.sub(1).abs(), 0.5)
    const isGrain = step(1.5, from.w)
    const isLink = isPearl.add(isGrain).oneMinus()
    const late = aftermath.sub(dice.x.mul(0.07))
    const pinched = smoothstep(0, 0.2, late)
    const since = late.sub(to.w)
    const free = since.max(0)
    const time = aftermath.mul(0.8)
    const sway = coast.mul(0.13)
    const [here, next] = [this.stretched(from.xyz, dice.w), this.stretched(to.xyz, dice.w)]
    const home = mix(here, next.add(off.xyz.mul(dice.y)), pinched)
    const flown = free.mul(-5).exp().oneMinus()
    const grain = carried(home, sway.add(flown.mul(off.w.mul(0.34).add(0.16))), time).add(vec3(0, free.mul(0.12), 0))
    const pearl = carried(next, sway, time)
    const thread = this.segment(carried(here, sway, time), carried(next, sway, time), 0.05)
    const life = dice.z.pow(2).mul(0.3).add(0.15)
    const [grainSize, pearlSize] = [off.w.pow(3).mul(0.009).add(0.0115), dice.y.mul(5.6)]
    material.positionNode = thread.mul(isLink).add(this.sprite(pearl, pearlSize).mul(isPearl)).add(this.sprite(grain, grainSize).mul(isGrain))
    const p = uv().sub(0.5).mul(2)
    const r = p.length()
    const edge = smoothstep(1, 0.8, r)
    const violet = mix(tint.mul(1.6), vec3(0.72, 0.36, 2.4), 0.36)
    // The thread thins out first where it is the farthest from its pearls, and a hair of it holds on for longest.
    const neck = varying(smoothstep(pinched.mul(1.25).sub(0.3), pinched.mul(1.25), dice.y.add(0.02)).mul(pinched.oneMinus().mul(0.85).add(0.15)).mul(smoothstep(0.5, 0.2, late)))
    const flash = varying(aftermath.mul(-13).exp().mul(1.3).add(1))
    const line = rim.mul(bell(p.y, 0.13).mul(2.7)).add(violet.mul(bell(p.y, 0.42).mul(0.75))).mul(neck).mul(flash)
    const whole = varying(smoothstep(0.2, 0, since).mul(pinched).mul(sin(aftermath.mul(60).add(dice.z.mul(50))).mul(0.12).add(0.92)))
    const ball = rim.mul(bell(r, 0.1).mul(4.2)).add(violet.mul(bell(r, 0.22).mul(1.1).add(bell(r, 0.46).mul(0.16)))).mul(whole).mul(edge)
    const hot = varying(free.mul(-9).exp())
    const twinkle = sin(aftermath.mul(dice.z.mul(50).add(60)).add(off.w.mul(60))).mul(0.5).add(0.5).pow(2).mul(1.2).add(0.55)
    const lit = varying(smoothstep(life, life.mul(0.1), free).mul(pinched).mul(mix(0.55, twinkle, flown)))
    const spark = mix(violet.mul(3.6), rim.mul(4), hot).mul(bell(r, 0.36)).mul(lit)
    material.colorNode = line.mul(isLink).add(ball.mul(isPearl)).add(spark.mul(isGrain)).mul(varying(smoothstep(1, 0.93, aftermath))).mul(shown)
  }

  /** The point of a channel in the actual room: those from the floor are stretched to it, all others to the wall. */
  private stretched(point: Node<'vec3'>, fromFloor: Node<'float'>) {
    return this.at(point.x, mix(point.y, point.y.mul(this.floor.div(-below)), fromFloor), mix(point.z.mul(this.back.div(-behind)), point.z, fromFloor))
  }
}
