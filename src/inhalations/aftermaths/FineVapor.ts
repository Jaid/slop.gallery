import type {Node} from 'three/webgpu'

import {mix, mx_noise_float, sin, smoothstep, uv, varying, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Aftermath from '../base/Aftermath.ts'
import {carried} from '../lib/carried.ts'
import {packed} from '../lib/packed.ts'
import {react} from '../lib/react.ts'
import {yawed} from '../lib/turns.ts'

/** how many droplets condense along each track */
const droplets = 60
const each = droplets + 1
/** A roll with most of its values close to 0, to either side. */
const near = (index: number, salt: number) => roll(index, salt) + roll(index, salt + 1) + roll(index, salt + 2) - 1.5
/** the ways the neutrons of the chain reaction flew, from one nucleus to the next */
function flights() {
  const pile = react()
  return pile.slice(1).map(({at, parent}) => ({
    from: pile[parent].at,
    to: at,
    /** how far out it ends, from 0 to 1 */
    out: Math.min(1, at.length() * 0.62),
  }))
}

/** The tracks the neutrons of the chain reaction leave, as a real cloud chamber shows them. Each is a hairline of mist, in which thousands of droplets condense. They sink and spread, a draft draws them out into veils, and it clears up patch by patch as they dry. */
export default class FineVapor extends Aftermath {
  constructor() {
    super('fine-vapor', flights().length * each)
    const {aftermath, coast, material, rim, shown, tint} = this
    // First the mist of each track, then its droplets.
    const [from, to, dice, off] = this.woven('track', () => {
      const ways = flights()
      return i => {
        const track = Math.floor(i / each)
        const way = ways[track]
        return [packed(way.from, Number(i % each > 0)), packed(way.to, (i % each - 1 + roll(i, 1)) / droplets), [roll(i, 2), roll(i, 3), roll(i, 4), way.out], [near(i, 5), near(i, 8), near(i, 11), roll(track, 14)]]
      }
    })
    const isDrop = from.w
    const time = aftermath.mul(0.8).add(3)
    const reach = coast.mul(dice.x.mul(0.1).add(0.19))
    const line = mix(from.xyz, to.xyz, to.w.clamp(0, 1))
    const place = this.still(line).add(off.xyz.mul(aftermath.pow(1.2).mul(0.075).add(0.007)))
    const drop = carried(place, reach, time, 1.6).sub(vec3(0, aftermath.pow2().mul(dice.x.mul(0.12).add(0.05)), 0))
    const [here, next] = [this.still(from.xyz), this.still(to.xyz)]
    const mist = this.segment(carried(here, reach.mul(0.5), time, 1.6), carried(next, reach.mul(0.5), time, 1.6), coast.mul(0.05).add(0.022))
    // Neighbors dry together, so the air clears in patches.
    const patch = mx_noise_float(place.mul(1.9).add(5)).mul(0.5).add(0.5)
    const dries = patch.mul(0.52).add(dice.y.mul(0.2)).add(dice.w.mul(0.12)).add(0.03)
    const since = aftermath.sub(dries)
    const wet = smoothstep(0.2, 0, since)
    const size = dice.z.pow(4).mul(0.012).add(0.0108).mul(wet.mul(0.55).add(0.45))
    material.positionNode = mix(mist, this.sprite(drop, size), isDrop)
    const p = uv().sub(0.5).mul(2)
    const blue = mix(vec3(0.34, 0.8, 1.8), tint.mul(1.3), 0.25)
    const pale = mix(blue, rim, dice.y.pow(2).mul(0.6).add(0.05))
    // A drop flashes up now and then as it turns past the light.
    const glint = sin(aftermath.mul(dice.x.mul(30).add(25)).add(dice.z.mul(80))).mul(0.5).add(0.5).pow(6).mul(2.2)
    const lit = varying(wet.mul(smoothstep(0, 0.12, aftermath.add(dice.x.mul(0.05)))).mul(glint.add(0.5)))
    const grain = varying(pale).mul(bell(p.length(), 0.42)).mul(lit).mul(1.2)
    // The hairline breaks up along the way.
    const u = uv().x
    const own = varying(off.w)
    const body = mx_noise_float(vec3(u.mul(5), own.mul(90), aftermath.mul(1.5))).mul(0.6).add(mx_noise_float(vec3(u.mul(19), own.mul(50), 4)).mul(0.35)).add(0.5)
    const thin = varying(smoothstep(-0.05, 0.6, aftermath).mul(1.3).sub(0.2))
    const soft = varying(coast)
    const hairline = mix(blue, rim, 0.4).mul(bell(p.y, soft.mul(0.22).add(0.24))).mul(smoothstep(thin, thin.add(0.35), body)).mul(soft.mul(-0.5).add(0.72))
    material.colorNode = mix(hairline, grain, isDrop).mul(varying(smoothstep(1, 0.92, aftermath))).mul(shown)
  }

  /** The point where Fission left it, turning on and spreading as slowly as its own tracks do. */
  private still(point: Node<'vec3'>) {
    const {x, y, z} = yawed(point, this.swell.mul(0.2).add(this.coast.mul(0.16)).add(0.58))
    return this.at(x, y, z).mul(this.coast.mul(0.06).add(1))
  }
}
