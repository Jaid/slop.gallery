import type {Node} from 'three/webgpu'

import {cos, float, mix, sin, smoothstep, step, uv, varying, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'
import {pitched, rolled} from './lib/turns.ts'

const stars = 2500

/** Two spiral galaxies fall toward each other, swing past and fling out long tails of stars. They merge in a burst of starlight that spirals down into the swelling ember. The stars flung out the farthest have broken free. They drift off and go out one by one, each with a last flare. */
export default class Andromeda extends Inhalation {
  constructor() {
    super('andromeda', stars * 2)
    const {age, coast, material, rim, story, swell, tint} = this
    const time = story.add(swell.mul(0.56))
    const star = this.seeds('star', index => {
      const heart = index < 220
      const radius = heart ? 0.1 * roll(index, 2) ** 1.6 : 0.03 + 0.55 * roll(index, 2) ** 0.82
      const arm = Math.floor(roll(index, 3) * 2) * Math.PI
      const spread = (roll(index, 4) - 0.5) * (heart ? turn : 1.15 * roll(index, 5))
      return [index % 2 * 2 - 1, radius, arm + Math.log(radius + 0.05) * 2.5 + spread, roll(index, 6)]
    })
    const kind = this.seeds('starlight', index => [roll(index, 7), roll(index, 8), roll(index, 9) - 0.5, Number(index < 2)])
    const side = star.x
    const second = side.mul(0.5).add(0.5)
    /** the way each galaxy’s heart takes: in, past the other one, out again and back for good */
    const heart = (when: Node<'float'>) => {
      const apart = smoothstep(0, 0.58, when).mul(-0.76).add(0.94).add(bell(when.sub(0.75), 0.11).mul(0.22)).mul(smoothstep(1.02, 0.83, when))
      const course = when.mul(1.34).add(smoothstep(0.27, 1.03, when).mul(4.3)).add(0.35)
      return vec3(cos(course), sin(course).mul(0.42), sin(course).mul(0.62)).mul(apart).mul(side)
    }
    // The outer stars hang on more loosely and fall behind, which draws them out into tails.
    const lag = star.y.pow(1.5).mul(smoothstep(0.34, 0.72, story)).mul(0.875)
    const spin = star.z.sub(time.mul(0.8).div(star.y.add(0.15)))
    const thick = kind.z.mul(0.05).mul(star.y.oneMinus())
    const loosened = smoothstep(0.48, 1, story).mul(0.42).add(1)
    const disk = vec3(cos(spin), 0, sin(spin)).mul(star.y).mul(loosened).add(vec3(0, thick, 0))
    const leaning = mix(rolled(pitched(disk, time.mul(0.19).add(0.95)), float(0.42)), rolled(pitched(disk, time.mul(0.26).add(0.55)), float(-0.85)), second)
    const free = step(0.43, star.y).mul(step(0.4, kind.x))
    const pull = this.fallen(star.y.mul(1.35).add(star.w.mul(0.2))).mul(free.oneMinus())
    const open = smoothstep(0, 0.27, story)
    const {x, y, z} = rolled(heart(time.sub(lag)).add(leaning), pull.mul(3.4).add(coast.mul(free).mul(0.4)))
    const point = this.at(x, y, z).mul(open).mul(pull.oneMinus()).mul(coast.mul(free).mul(star.w.mul(0.5).add(0.25)).add(1))
    const burst = smoothstep(0.86, 1, story).mul(swell.mul(-0.5).add(1)).mul(coast.oneMinus())
    const out = this.gone(star.w, 0.3).mul(free)
    const last = out.oneMinus().mul(bell(out.sub(0.35), 0.2).mul(2.6).add(1))
    const giant = kind.x.pow(18)
    const nucleus = kind.w
    const size = mix(kind.x.mul(0.011).add(0.017).add(giant.mul(0.045)), 0.36, nucleus)
    material.positionNode = this.sprite(point, size.mul(burst.mul(0.45).add(1)))
    const p = uv().sub(0.5).mul(2)
    const d = p.length()
    const old = vec3(2.7, 1.45, 0.52)
    const young = mix(tint.mul(2.4), vec3(0.42, 0.92, 2.9), second)
    const nebula = step(0.93, kind.y)
    const dye = mix(mix(old, young, smoothstep(0.05, 0.24, star.y)), vec3(3, 0.3, 0.72), nebula)
    const twinkle = sin(age.mul(58).add(star.w.mul(60))).mul(0.24).add(0.82)
    const sparkle = bell(d, 0.3).mul(1.2).add(bell(d, 0.62).mul(0.17)).add(bell(p.x.mul(p.y), 0.012).mul(bell(d, 0.4)).mul(giant).mul(2.2))
    const glow = bell(d, 0.11).mul(2.6).add(bell(d, 0.38).mul(0.42))
    const light = mix(dye.mul(sparkle).mul(twinkle), old.add(rim).mul(glow).mul(0.72), nucleus)
    material.colorNode = light.mul(varying(open.mul(burst.mul(1.1).add(0.7)).mul(smoothstep(1, 0.7, pull)).mul(last)))
  }
}
