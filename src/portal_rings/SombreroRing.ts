import type {Field} from './base/PhasedRing.ts'
import type {F, V3} from './lib/patterns.ts'

import {atan, cos, exp, float, max, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {around, noise, spun, twinkle} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

export default class SombreroRing extends PhasedRing {
  readonly description = 'A giant galaxy seen almost from its edge, tilted like the brim of a hat through the portal. Its band of black dust passes in front of the light and its far side behind it, ringed by a haze of golden stars and two thousand star clusters in a sphere.'
  override readonly grains = [this.swarm(13_000, mote => {
    const {age, clock, out, rim, roll, swirl, wane} = mote
    const isHalo = step(0.84, roll(1))
    const far = roll(2).pow(1.1)
    const reach = far.mul(out).mul(1.35).add(1.08)
    const angle = roll(3).mul(turn).add(age.mul(2.4).div(reach))
    const flat = roll(4).add(roll(5)).sub(1).mul(0.035)
    const tilted = this.plane(vec3(cos(angle).mul(reach), sin(angle).mul(reach), flat), age)
    const [lon, lat] = [roll(3).mul(turn), roll(6).mul(2).sub(1)]
    const ball = lat.mul(lat).oneMinus().sqrt()
    const wide = roll(7).pow(1.6).mul(out).mul(1.5).add(1.04)
    const halo = vec3(cos(lon).mul(ball), lat, sin(lon).mul(ball)).mul(wide)
    const bright = roll(8).pow(6)
    const goes = roll(9).mul(0.6).add(0.14)
    const left = smoothstep(goes.add(0.22), goes, wane).mul(smoothstep(0, 0.1, age))
    const gold = mix(vec3(1.5, 1, 0.56), vec3(rim), 0.34)
    return {
      at: mix(tilted, halo, isHalo),
      light: mix(mix(gold, mix(vec3(0.6, 0.82, 1.7), swirl.mul(1.4), 0.4), smoothstep(0.4, 0.95, far)), gold, isHalo).mul(bright.mul(3.2).add(isHalo.mul(0.5)).add(0.5)).mul(twinkle(clock, roll(10), 14, 2).mul(0.4).add(0.75)).mul(left),
      size: bright.mul(0.01).add(isHalo.mul(0.0035)).add(0.0106),
      solid: left.mul(isHalo.oneMinus()).mul(0.35),
    }
  })]
  override readonly hush = 0.36
  readonly id = 'sombrero'
  override readonly lifetime = 1.3
  override readonly pace = 0.8
  override readonly reach = 1.15
  readonly title = 'Sombrero'

  protected override draw({age, out, p, rho, rim, swirl, wane}: Field) {
    const q = spun(p, float(-0.26))
    const open = cos(age.mul(0.2).add(1.2))
    const flat = vec2(q.x, q.y.div(open))
    const radius = flat.length()
    const u = radius.sub(1.04).div(out.mul(1.35).max(0.02))
    const azimuth = atan(flat.y, flat.x).sub(age.mul(2.4).div(radius.max(1)))
    const isNear = smoothstep(0.012, -0.012, q.y)
    const seen = max(isNear, smoothstep(0.99, 1.03, rho))
    const grooves = noise(around(azimuth, 1.6, radius.mul(17))).mul(0.5).add(noise(around(azimuth, 3, radius.mul(43))).mul(0.35)).add(0.72)
    const disk = smoothstep(-0.02, 0.06, u).mul(smoothstep(1, 0.5, u)).mul(seen)
    // Dust lies in a narrow outer ring and hides what is behind it.
    const torn = noise(around(azimuth, 7, radius.mul(9))).mul(0.09).add(noise(around(azimuth, 21, radius.mul(24))).mul(0.05))
    const dust = bell(u.sub(0.72).add(torn), 0.1).mul(smoothstep(0.35, 0.8, noise(around(azimuth, 12, radius.mul(14))).mul(0.7).add(0.9))).mul(seen).mul(isNear.mul(0.55).add(0.45))
    const bulge = exp(rho.sub(1).max(0).mul(-2.7)).mul(smoothstep(0.98, 1.03, rho)).mul(0.42)
    const gold = mix(vec3(1.25, 0.84, 0.48), vec3(rim), 0.36)
    const color = mix(gold, mix(vec3(0.5, 0.68, 1.3), vec3(swirl), 0.45), smoothstep(0.35, 0.95, u))
    const left = wane.oneMinus().pow(1.5).mul(smoothstep(0, 0.1, age))
    return {
      cover: disk.mul(0.62).max(dust).mul(left),
      light: color.mul(disk.mul(grooves).mul(exp(u.max(0).mul(-1.1))).mul(0.85)).add(gold.mul(bulge)).mul(dust.min(1).mul(0.93).oneMinus()).mul(left),
    }
  }

  /** The point of the disk, tipped over into the room and leaning. */
  private plane(point: V3, age: F) {
    const tip = age.mul(0.2).add(1.2)
    const x = point.x
    const y = point.y.mul(cos(tip)).add(point.z.mul(sin(tip)))
    const z = point.y.mul(sin(tip)).negate().add(point.z.mul(cos(tip)))
    return vec3(spun(vec2(x, y), float(0.26)), z)
  }
}
