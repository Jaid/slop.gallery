import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'

import {cos, float, mix, positionGeometry, sin, smoothstep, step, uniform, uv, varying, vec3} from 'three/tsl'

import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation, {roll} from './base/Inhalation.ts'

/** Each star has its own cloud following it, drawn a little farther out on the same path instead of keeping a history of the star’s positions. */
export default class Starfall extends Inhalation {
  private readonly ceiling = uniform(3)
  private readonly floor = uniform(-3)

  constructor() {
    const stars = 53
    const cloud = 56
    super('starfall', cloud * stars)
    const {age, material, tint} = this
    const seed = this.seeds('cluster', index => {
      const i = Math.floor(index / cloud)
      return [i * 2.39996, roll(i, 21), roll(i, 22), roll(i, 23)]
    })
    const dust = this.seeds('firefly', i => [i % cloud / cloud, roll(i, 5), roll(i, 6), roll(i, 7)])
    const sun = float(1).sub(step(0.01, dust.x))
    const start = seed.y.mul(0.58).add(0.04)
    const duration = seed.z.mul(0.055).add(0.3)
    // The last clouds stretch less, so even their last grains land by the first introduction.
    const delay = dust.x.mul(float(0.995).sub(start).sub(duration).min(0.117))
    const since = age.sub(start).sub(delay)
    const u = since.div(duration).clamp(0, 1)
    const fall = u.pow(2.62)
    const left = float(1).sub(fall)
    const spread = dust.x.sqrt().mul(0.27).mul(left)
    const angle = seed.x.add(age.mul(0.14)).add(u.pow2().mul(seed.w.sub(0.52)).mul(3.2))
    const r = seed.z.mul(1.5).add(0.72).mul(left)
    const drift = age.mul(4).add(seed.x)
    const x = cos(angle).mul(r).add(dust.y.sub(0.5).mul(spread)).add(sin(drift).mul(left).mul(0.1))
    const y = sin(angle).mul(r).mul(0.76).add(dust.z.sub(0.5).mul(spread)).add(sin(drift.mul(1.3)).mul(left).mul(0.09))
    const z = seed.w.sub(0.32).mul(left).mul(1.75).add(dust.w.sub(0.5).mul(spread))
    const glint = sin(age.mul(24).add(dust.y.mul(6)).add(seed.x)).mul(0.3).add(0.7)
    const size = mix(dust.w.mul(0.052).add(0.033), seed.z.mul(0.19).add(0.22), sun).mul(glint.mul(0.4).add(0.65))
    const point = this.tangent.mul(x).add(vec3(0, y, 0)).add(this.normal.mul(z))
    material.positionNode = point.add(this.right.mul(positionGeometry.x).add(this.upward.mul(positionGeometry.y)).mul(size))
    // Let each grain die away before the floor or ceiling can slice through its glow.
    const height = varying(y)
    const air = smoothstep(this.floor, this.floor.add(0.46), height).mul(smoothstep(this.ceiling, this.ceiling.sub(0.46), height))
    material.opacityNode = this.gain.mul(air)
    const lit = smoothstep(-0.18, 0.012, since).mul(smoothstep(1, 0.94, u)).mul(glint).mul(smoothstep(0.04, 0.18, age))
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
