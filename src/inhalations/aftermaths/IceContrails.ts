import type {Node} from 'three/webgpu'

import {clamp} from 'math'
import {abs, cos, cross, dot, mix, mx_noise_float, sin, smoothstep, step, uv, varying, vec2, vec3, vec4} from 'three/tsl'
import {Vector3} from 'three/webgpu'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Aftermath from '../base/Aftermath.ts'
import {carried} from '../lib/carried.ts'

/** the way of a mote: where it starts around the ember, how far out, how much it bends and how far it leans out into the room */
type Wake = readonly [angle: number, reach: number, bend: number, lift: number]

/** how many of the motes’ ways hang in the air */
const wakes = 22
const wakeOf = (i: number): Wake => [(i + roll(i, 1) * 0.6) * turn / wakes, 1.35 + roll(i, 2) * 1.15, 0.9 + roll(i, 3) * 0.9, roll(i, 4)]
/** How long the way is in meters, and where on it, from 0 to 1, one gets to after some of them. */
function measured(wake: Wake) {
  const cuts = 240
  const passed = [0]
  for (let cut = 1; cut <= cuts; cut++) {
    passed.push(passed[cut - 1] + pointOf(wake, cut / cuts).distanceTo(pointOf(wake, (cut - 1) / cuts)))
  }
  const length = passed[cuts]
  return {
    length,
    at: (meters: number) => {
      const next = clamp(passed.findIndex(sum => sum >= Math.min(meters, length)), 1, cuts)
      return (next - 1 + (meters - passed[next - 1]) / (passed[next] - passed[next - 1])) / cuts
    },
  }
}
function pointOf([start, reach, bend, lift]: Wake, u: number) {
  const left = 0.94 - 0.74 * u
  const angle = start + (1 - left) * bend
  const far = left ** 1.25 * reach
  return new Vector3(Math.cos(angle) * far, Math.sin(angle) * far * 0.74, (lift - 0.36) * far * 0.75)
}
/** the pieces of both lines and the ice crystals they crumble into, for each wake */
const pieces = 60
const crystals = 940
const each = pieces * 2 + crystals

/** Contrails that freeze. The ways the motes came hang in the air as twin vapor trails. They turn to ice, and from far out toward the ember they crumble into crystals. Those fall in streaks, the heavy ones ahead, bent by the wind like the hooks of cirrus clouds. They glitter in the colors of mother-of-pearl as they tumble, some with six rays, and melt away. */
export default class IceContrails extends Aftermath {
  constructor() {
    super('ice-contrails', wakes * each)
    const {aftermath, coast, material, rim, shown, tint} = this
    // First the twin lines, then the crystals.
    const [wake, spot, dice, fluff] = this.woven('ice', () => {
      const ways = Array.from({length: wakes}, (_, i) => ({
        wake: wakeOf(i),
        ...measured(wakeOf(i)),
      }))
      return i => {
        const {at, length, wake: way} = ways[Math.floor(i / each)]
        const n = i % each
        if (n < pieces * 2) {
          const [piece, hand] = [n % pieces, n < pieces ? 1 : -1]
          return [way, [at(length * piece / pieces), at(length * (piece + 1) / pieces), hand, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
        }
        const share = roll(i, 1) * length
      // Every hand’s breadth or so, a streak starts from a clump.
        const clump = (Math.floor(share / 0.115) + 0.5 + (roll(Math.floor(share / 0.115) + Math.floor(i / each) * 50, 2) - 0.5) * 0.7) * 0.115
        const isStar = roll(i, 3) > 0.968
        return [way, [at(share), at(Math.min(length, clump)), roll(i, 4) < 0.5 ? 1 : -1, isStar ? 2 : 1], [roll(i, 5), roll(i, 6), roll(i, 7), roll(i, 8)], [roll(i, 9) - 0.5, roll(i, 10) - 0.5, roll(i, 11) - 0.5, roll(i, 12)]]
      }
    })
    const isCrystal = step(0.5, spot.w)
    const isStar = step(1.5, spot.w)
    const lean = sin(wake.w.mul(40)).mul(0.5)
    const time = aftermath.mul(0.8).add(2)
    const sway = coast.mul(0.05)
    // The edge doesn’t get through everywhere at the same speed.
    const crumbles = spot.x.mul(0.36).add(wake.w.mul(11).fract().mul(0.1)).add(mx_noise_float(vec3(spot.x.mul(9), wake.w.mul(60), 3)).mul(0.09)).add(0.09)
    const since = aftermath.sub(crumbles).sub(dice.y.mul(0.05).mul(isCrystal))
    const free = since.max(0)
    const wide = mix(1, 1.35, coast)
    const twin = (u: Node<'float'>) => {
      const {at, side} = this.bearings(wake, u, lean)
      return at.add(side.mul(spot.z).mul(wide).mul(this.apart(u)))
    }
    const from = twin(spot.x)
    const broad = this.apart(spot.x).mul(coast.mul(0.8).add(2.3))
    const line = this.ribbon(share => carried(twin(mix(spot.x, spot.y, share)), sway, time, 1.6), broad, 0.05)
    const weight = dice.x.pow(1.6)
    const fall = free.mul(weight.mul(0.85).add(0.08)).add(free.pow2().mul(weight.mul(1.1).add(0.12)))
    const gathered = free.mul(-5).exp().oneMinus()
    const start = mix(from, this.way(wake, spot.y), gathered.mul(0.8)).add(fluff.xyz.mul(gathered.mul(0.052).add(0.006)))
    const wind = this.at(fall.pow(1.6).mul(0.62), fall.negate(), fall.mul(0.12))
    const crystal = carried(start, sway.add(gathered.mul(dice.y.mul(0.05).add(0.02))), time, 1.6).add(wind)
    material.positionNode = mix(line, this.sprite(crystal, mix(dice.z.pow(5).mul(0.009).add(0.0105), dice.z.mul(0.035).add(0.05), isStar)), isCrystal)
    const p = uv().sub(0.5).mul(2)
    const near = from.length().mul(-1.1).exp().mul(0.9).add(0.62)
    const pale = mix(rim, tint, 0.3)
    // Crystals of one size, all as far from the light, share a color, as in the clouds that shine like mother-of-pearl.
    const phase = crystal.length().mul(1.15).add(weight.mul(0.5)).add(dice.y.mul(0.16)).add(aftermath.mul(0.5))
    const pearl = cos(vec3(0, 0.36, 0.68).add(phase).mul(turn)).mul(0.55).add(0.82)
    const spin = dice.w.mul(turn).add(aftermath.mul(dice.y.sub(0.5)).mul(3))
    const tips = smoothstep(0, 0.1, spot.x).mul(smoothstep(1, 0.92, spot.x))
    // Fragments only take so many inputs, so these share theirs.
    const told = varying(vec4(since, broad, near, tips))
    const frozen = varying(vec4(mix(from, twin(spot.y), uv().x), spin))
    const across = p.y.mul(told.y)
    const mist = this.mist(frozen.xyz, p.y, smoothstep(-0.32, 0.24, told.x))
    const ice = pale.mul(bell(across, 0.0042).mul(smoothstep(0.012, -0.012, told.x)).add(mist.mul(0.55))).mul(told.z).mul(aftermath.mul(-7).exp().mul(0.6).add(1)).add(rim.mul(bell(across, 0.007)).mul(bell(told.x, 0.014)).mul(3))
    const life = dice.y.mul(0.24).add(0.2)
    // Its faces flash up as it tumbles.
    const tumbles = sin(aftermath.mul(dice.z.mul(26).add(20)).add(dice.w.mul(90))).mul(0.5).add(0.5)
    const flash = mix(tumbles.pow(9).mul(3.4).add(0.42), tumbles.pow(5).mul(2.2), isStar)
    const lit = varying(mix(pale, pearl.mul(rim).mul(1.25), gathered).mul(flash).mul(smoothstep(life, life.mul(0.15), free)).mul(mix(0.3, 1, step(0, since))).mul(near))
    const r = p.length()
    const ray = (k: number) => bell(abs(dot(p, vec2(cos(frozen.w.add(k * Math.PI / 3)), sin(frozen.w.add(k * Math.PI / 3))))), 0.045)
    const star = ray(0).add(ray(1)).add(ray(2)).mul(bell(r, 0.34)).mul(smoothstep(1, 0.7, r)).mul(1.1).add(bell(r, 0.11).mul(1.4))
    const speck = bell(r, 0.4).mul(1.6)
    material.colorNode = mix(ice, lit.mul(mix(speck, star, isStar)), isCrystal).mul(told.w).mul(smoothstep(1, 0.93, aftermath)).mul(shown)
  }

  /** Half the distance between the twins in meters. They close up toward the ember. */
  private apart(u: Node<'float'>) {
    return u.mul(-0.025).add(0.038)
  }

  /** The point on the way and what lies beside it. The pair of trails lies in a plane turned by the `lean`. */
  private bearings(wake: Node<'vec4'>, u: Node<'float'>, lean: Node<'float'>) {
    const at = this.way(wake, u)
    const ahead = this.way(wake, u.add(0.004)).sub(at).normalize()
    const flat = cross(this.normal, ahead).normalize()
    return {
      at,
      side: flat.mul(cos(lean)).add(cross(ahead, flat).mul(sin(lean))),
    }
  }

  /** The mist round a line, from −1 to 1 `across` it, frayed into fine puffs. The puffs hang on to the `place` it had at first, so they move along with it, and wear off up to a `worn` of 1. */
  private mist(place: Node<'vec3'>, across: Node<'float'>, worn: Node<'float'>) {
    const at = place.add(vec3(0, 0, across.mul(0.06)))
    const puffs = mx_noise_float(at.mul(vec3(15, 15, 22))).mul(0.62).add(mx_noise_float(at.mul(vec3(41, 41, 60)).add(7)).mul(0.36)).add(0.52)
    const thin = worn.mul(1.5).sub(0.32)
    return bell(across, puffs.saturate().mul(0.2).add(0.24)).mul(smoothstep(thin, thin.add(0.5), puffs)).mul(puffs.mul(0.7).add(0.45)).mul(smoothstep(1, 0.7, across.abs()))
  }

  private way(wake: Node<'vec4'>, u: Node<'float'>) {
    const left = u.mul(-0.74).add(0.94)
    const angle = wake.x.add(left.oneMinus().mul(wake.z)).add(this.coast.mul(0.1))
    const far = left.pow(1.25).mul(wake.y)
    return this.at(cos(angle).mul(far), sin(angle).mul(far).mul(0.74), wake.w.sub(0.36).mul(far).mul(0.75))
  }
}
