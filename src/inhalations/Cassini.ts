import {atan, cos, float, mix, mx_noise_float, positionGeometry, sin, smoothstep, step, uv, varying, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'
import {pitched, rolled, yawed} from './lib/turns.ts'

const crust = 1250
const mantle = 1100
const moon = 0.33

/** Cassini, after the man who found the gap in Saturn’s rings. A little moon strays too close. The tide cracks its crust, pulls it apart into an arc of molten rubble and wraps that into a ring, which rains into the swelling ember. Its dust stays in orbit, a thin cold ring like Saturn’s that glints as it turns and wears away. */
export default class Cassini extends Inhalation {
  constructor() {
    super('cassini', crust + mantle)
    const {age, coast, material, rim, story, swell, tint} = this
    const chunk = this.seeds('chunk', index => {
      const shell = index < crust
      const y = shell ? 1 - 2 * (index + 0.5) / crust : roll(index, 2) * 2 - 1
      const around = shell ? index * 2.39996 : roll(index, 3) * turn
      const radius = shell ? 1 : 0.94 * roll(index, 4) ** (1 / 3)
      const flat = Math.sqrt(1 - y * y)
      return [flat * Math.cos(around) * radius, y * radius, flat * Math.sin(around) * radius, Number(shell)]
    })
    const dice = this.seeds('rubble', index => [roll(index, 5), roll(index, 6), roll(index, 7), roll(index, 8)])
    const shell = chunk.w
    /** the finest of the rubble, which stays */
    const dust = step(0.42, dice.w).mul(shell.oneMinus())
    const open = smoothstep(0, 0.23, story)
    // The near side orbits faster than the far side. Once nothing holds the moon together, that alone unrolls it into a ring.
    const torn = smoothstep(0.34, 0.98, story)
    const body = yawed(chunk.xyz, story.mul(2.2).add(swell.mul(1.2)))
    const distance = story.mul(-0.17).add(1.02)
    const pull = this.fallen(body.x.mul(0.17).add(dice.x.mul(0.66)).add(0.17)).mul(dust.oneMinus())
    const radius = body.x.mul(moon).mul(torn.mul(0.12).add(1)).add(dice.y.sub(0.5).mul(torn).mul(0.12)).add(distance).mul(pull.oneMinus()).mul(coast.mul(dust).mul(0.22).add(1))
    const angle = story.mul(2).add(swell.mul(0.6)).add(coast.mul(dice.z.sub(0.5).mul(6).add(1.3)).mul(dust)).sub(2.15).add(body.z.mul(moon).div(distance)).sub(body.x.add(dice.z.sub(0.5).mul(0.55)).mul(torn.pow(1.7)).mul(3)).add(pull.mul(4.2))
    const height = body.y.mul(moon).mul(torn.mul(-0.78).add(1)).mul(pull.oneMinus()).mul(coast.mul(dust).mul(-0.75).add(1))
    const {x, y, z} = rolled(pitched(vec3(cos(angle).mul(radius), height, sin(angle).mul(radius)), float(0.5)), float(0.3))
    const place = this.at(x, y, z).mul(open)
    const loose = smoothstep(0.02, 0.35, torn)
    const spin = dice.w.mul(6).add(loose.mul(story.add(swell)).mul(dice.x.sub(0.5)).mul(26))
    const size = mix(dice.y.pow(3).mul(0.032).add(0.012).add(swell.mul(dust).mul(0.012)), mix(0.05, dice.y.mul(0.038).add(0.02), loose), shell).mul(open)
    const corner = positionGeometry.xy
    const spun = this.right.mul(corner.x.mul(cos(spin)).sub(corner.y.mul(sin(spin)))).add(this.upward.mul(corner.x.mul(sin(spin)).add(corner.y.mul(cos(spin)))))
    material.positionNode = place.add(spun.mul(size))
    const p = uv().sub(0.5).mul(2)
    const d = p.length()
    // A lump of rock: broken edges, lit from the upper left, glowing where it cracked.
    const jag = cos(atan(p.y, p.x).mul(3).add(dice.z.mul(20))).mul(0.13).add(cos(atan(p.y, p.x).mul(5).add(dice.x.mul(30))).mul(0.09)).add(0.76)
    const rock = smoothstep(jag, jag.sub(0.1), d)
    const light = varying(body.x.mul(-0.5).add(chunk.y.mul(0.62)).add(body.z.mul(0.62)).max(0).mul(loose.oneMinus()).add(loose.mul(0.5)))
    const front = varying(mix(smoothstep(-0.05, 0.2, body.z), 1, loose))
    const maria = varying(mx_noise_float(chunk.xyz.mul(2.7)).mul(0.5).add(0.62))
    const stone = vec3(rim.r, rim.g, rim.b).mul(0.4).add(vec3(0.3, 0.26, 0.24)).mul(light.mul(0.21).add(0.02)).mul(maria)
    const hot = varying(bell(torn.sub(0.3), 0.33).mul(0.5).add(torn.mul(0.42)).add(smoothstep(0.19, 0.41, story).mul(0.42).mul(loose.oneMinus())))
    const magma = mix(vec3(3, 0.6, 0.04), tint.mul(2.5), varying(pull))
    const crack = bell(d.sub(jag.sub(0.05)), 0.09).mul(hot)
    const lump = stone.mul(rock).add(magma.mul(crack.add(rock.mul(hot).mul(dice.x.mul(0.36))))).mul(front)
    const spark = magma.mul(bell(d, 0.26).mul(1.25).add(bell(d, 0.6).mul(0.2))).mul(hot).mul(sin(age.mul(68).add(dice.w.mul(50))).mul(0.35).add(0.75))
    const glint = varying(sin(age.mul(30).add(dice.y.mul(80))).max(0).pow(6).mul(7).add(2.2).mul(this.gone(dice.x, 0.5).oneMinus()))
    const cold = mix(rim, vec3(0.75, 0.7, 0.66), 0.5).mul(bell(d, 0.3)).mul(glint)
    material.colorNode = mix(mix(spark, cold, varying(swell.mul(dust))), lump, shell).mul(varying(open.mul(smoothstep(1, 0.76, pull))))
  }
}
