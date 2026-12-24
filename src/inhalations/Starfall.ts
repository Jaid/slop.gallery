import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'

import {cos, float, mix, positionGeometry, sin, smoothstep, step, uniform, uv, varying, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'

/** Stars kindle, each in a cloud of its own. As the ember swells they plunge into it, pulling their dust behind them. Some of the dust never makes it. It hangs in the air, sinks like snow and goes out grain by grain. */
export default class Starfall extends Inhalation {
  private readonly ceiling = uniform(3)
  private readonly floor = uniform(-3)

  constructor() {
    const stars = 53
    const cloud = 56
    super('starfall', cloud * stars)
    const {aftermath, age, material, story, swell, tint} = this
    const seed = this.seeds('cluster', index => {
      const i = Math.floor(index / cloud)
      return [i * 2.39996, roll(i, 21), roll(i, 22), roll(i, 23)]
    })
    const dust = this.seeds('firefly', i => [i % cloud / cloud, roll(i, 5), roll(i, 6), roll(i, 7)])
    const sun = float(1).sub(step(0.01, dust.x))
    /** the outskirts of each cloud, which stay */
    const stays = step(0.74, dust.x)
    const kindled = smoothstep(seed.y.mul(0.5), seed.y.mul(0.5).add(0.36), story)
    // The star goes first and draws its cloud out into a tail.
    const fall = this.fallen(seed.y.mul(0.35).add(dust.x.mul(0.85))).mul(stays.oneMinus())
    const left = fall.oneMinus()
    const spread = dust.x.sqrt().mul(kindled.mul(0.16).add(0.13)).mul(left)
    const angle = seed.x.add(age.mul(0.2)).add(fall.mul(seed.w.sub(0.52)).mul(3.2))
    // They all lean in a little as the ember is pinched shut.
    const r = seed.z.mul(1.5).add(0.72).mul(story.pow2().mul(-0.12).add(1)).mul(left)
    const drift = age.mul(5).add(seed.x)
    const sunk = aftermath.pow(1.6).mul(dust.w.mul(0.55).add(0.3)).mul(stays)
    const astray = sin(aftermath.mul(5).add(dust.y.mul(20))).mul(aftermath).mul(stays).mul(0.07)
    const x = cos(angle).mul(r).add(dust.y.sub(0.5).mul(spread)).add(sin(drift).mul(left).mul(0.1)).add(astray)
    const y = sin(angle).mul(r).mul(0.76).add(dust.z.sub(0.5).mul(spread)).add(sin(drift.mul(1.3)).mul(left).mul(0.09)).sub(sunk)
    const z = seed.w.sub(0.32).mul(left).mul(1.75).add(dust.w.sub(0.5).mul(spread)).add(astray)
    const glint = sin(age.mul(24).add(dust.y.mul(6)).add(seed.x)).mul(0.3).add(0.7)
    const size = mix(dust.w.mul(0.052).add(0.033), seed.z.mul(0.19).add(0.22), sun).mul(glint.mul(0.4).add(0.65))
    const point = this.tangent.mul(x).add(vec3(0, y, 0)).add(this.normal.mul(z))
    material.positionNode = point.add(this.right.mul(positionGeometry.x).add(this.upward.mul(positionGeometry.y)).mul(size))
    // Let each grain die away before the floor or ceiling can slice through its glow.
    const height = varying(y)
    const air = smoothstep(this.floor, this.floor.add(0.46), height).mul(smoothstep(this.ceiling, this.ceiling.sub(0.46), height))
    material.opacityNode = this.gain.mul(air)
    const lingers = this.gone(dust.y, 0.3).oneMinus().mul(swell.mul(-0.35).add(1))
    const lit = kindled.mul(smoothstep(1, 0.88, fall)).mul(glint).mul(mix(1, lingers, stays))
    const color = mix(this.ink(100, 54, 0.685591), this.ink(96, 71, 1.193354), dust.y)
    const glow = mix(color, tint, fall.mul(0.72)).mul(dust.w.mul(1.15).add(0.6))
    const p = uv().sub(0.5).mul(2)
    const distance = p.length()
    const spike = bell(p.x, 0.019).add(bell(p.y, 0.019)).mul(bell(distance, 0.48)).mul(sun)
    const halo = bell(distance, 0.41).mul(0.27).add(bell(distance, 0.19).mul(0.98))
    const pin = bell(distance, 0.089).mul(sun.mul(5).add(2.7))
    material.colorNode = varying(glow.mul(lit)).mul(halo).add(this.ink(80, 85, 0.886672).mul(pin.add(spike.mul(4))).mul(varying(lit)))
  }

  override place(frame: PortalFrame) {
    super.place(frame)
    this.floor.value = frame.floor - frame.center[1]
    this.ceiling.value = frame.ceiling === undefined ? 3 : frame.ceiling - frame.center[1]
  }
}
