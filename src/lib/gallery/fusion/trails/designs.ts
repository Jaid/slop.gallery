import type {TrailDesign} from './choice.ts'
import type Ink from './Ink.ts'
import type {Scalar} from './Ink.ts'
import type {Node} from 'three/webgpu'

import {cameraPosition, cos, cross, float, mix, mx_noise_float, sin, smoothstep, vec3} from 'three/tsl'
import {Vector3} from 'three/webgpu'

import {jewels} from './choice.ts'
import {bell, line} from './Ink.ts'

const turn = Math.PI * 2
const gone = (age: Scalar, end: Scalar, span: number) => smoothstep(end.sub(span), end, age).oneMinus()
/** Wind a few hairs round each of the old sapphire, coral and gold threads. Every hair has its own weak spots along the length of the *laid* silk. */
function gossamer(ink: Ink) {
  ink.strip(0.27, ({meters, age, y}) => {
    const spin = meters.mul(4.7).add(ink.offset).add(sin(meters.mul(2.6)).mul(0.45))
    const drying = ink.dry.add(age.mul(0.28))
    const weave = sin(meters.mul(2.3).add(ink.offset)).mul(0.033).add(0.119)
    let light: Node<'vec3'> = vec3(0)
    for (const [index, color] of jewels.entries()) {
      const phase = spin.add(index * turn / 3)
      const near = cos(phase).mul(0.5).add(0.5)
      const across = y.sub(sin(phase).mul(weave))
      const knots = mx_noise_float(vec3(meters.mul(4.1), index + 0.35, ink.offset)).mul(0.45)
      const body = gone(drying, knots.add(0.57), 0.24)
      const filament = line(across, near.mul(0.006).add(0.0045))
      const glow = bell(across, 0.033).mul(0.24).add(bell(across, 0.071).mul(0.052))
      let hairs: Scalar = float(0)
      for (const side of [-1, 1]) {
        const wind = sin(meters.mul(14 + side * 4).add(index * 2.8)).mul(0.009)
        const fray = drying.mul(0.033).add(0.019).add(wind)
        const breaks = sin(meters.mul(9 + side * 5).add(index * 3)).mul(0.19).sub(knots.mul(0.47))
        hairs = hairs.add(line(across.sub(fray.mul(side)), 0.0035).mul(gone(drying, breaks.add(0.83), 0.22)))
      }
      const glint = bell(across, 0.017).mul(bell(cos(phase.mul(1.7)), 0.14)).mul(gone(drying, knots.add(0.8), 0.21))
      const thread = filament.add(glow).mul(body).add(hairs.mul(drying.mul(0.85).add(0.56)))
      const faceLight = vec3(...color).mul(thread).mul(near.pow2().mul(3.35).add(1.15))
      light = light.add(faceLight).add(vec3(3.1, 2.8, 2.1).mul(glint))
    }
    return light
  })
}
/** Liquid fire with a much shorter life than the grains flung to either side of the stroke. */
function cinders(ink: Ink) {
  ink.strip(0.19, ({meters, age, y}) => {
    const vein = mx_noise_float(vec3(meters.mul(4), y.mul(8), ink.offset)).mul(0.024)
    const x = y.add(vein)
    const hot = age.add(ink.dry.mul(1.67))
    const broken = gone(hot, vein.mul(10).add(0.83), 0.55)
    return vec3(3.6, 1.38, 0.31).mul(bell(x, 0.015)).add(vec3(2.42, 0.31, 0.013).mul(bell(x, 0.061))).mul(broken)
  })
  const across = new Vector3
  ink.stamps(147, ({point, direction, dice: [a, b, c, d]}, up) => {
    const spread = 0.035 + 0.37 * b ** 2
    point.addScaledVector(up, (a * 2 - 1) * spread).addScaledVector(across.crossVectors(up, direction), (c - 0.5) * 0.21)
    direction.addScaledVector(up, d * 1.25 - 0.625).normalize()
  }, ({p, dice, age, center, axis}) => {
    const heat = ink.dry.add(age.mul(0.28))
    const left = gone(heat, dice.w.mul(0.31).add(dice.z.mul(0.44)).add(0.39), 0.27)
    const size = dice.z.pow2().mul(0.025).add(0.012).mul(left.mul(0.68).add(0.32))
    const stretch = heat.mul(1.9).oneMinus().max(0).mul(dice.y.mul(2.9).add(1)).add(0.69)
    const side = cross(cameraPosition.sub(center), axis).normalize()
    const shift = side.mul(p.y).add(axis.mul(p.x.mul(stretch))).mul(size)
    const core = bell(p.length(), 0.32).mul(3.6).add(bell(p.length(), 0.62).mul(0.35))
    const flicker = sin(dice.x.mul(41).add(heat.mul(22))).mul(0.27).add(0.94)
    const tint = mix(vec3(1.62, 0.054, 0.004), vec3(1.63, 0.96, 0.22), dice.x.sub(heat.mul(0.85)).add(0.28).saturate())
    return {
      shift,
      color: tint.mul(core).mul(flicker).mul(left),
    }
  })
}
/** A scalloped lower edge and pleats of different heights. The lower edge evaporates through the curtain, without translating it. */
function aurora(ink: Ink) {
  ink.strip(0.45, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const fold = sin(x.mul(6.7).add(sin(x.mul(10.3)).mul(0.84)))
    const hem = y.add(0.138).add(fold.mul(0.076)).add(sin(x.mul(3.8)).mul(0.042))
    const pleat = x.add(hem.mul(0.12)).add(hem.mul(fold).mul(0.16))
    const flute = mx_noise_float(vec3(pleat.mul(17), 3.8, 1.1)).mul(0.7)
    const fine = mx_noise_float(vec3(pleat.mul(55), 2.3, 5.5)).mul(0.59)
    const height = hem.div(flute.mul(0.14).add(fold.mul(0.079)).add(0.396).max(0.24))
    const pleats = fine.add(flute).add(0.65).max(0).pow2()
    const heat = age.mul(0.24).add(ink.dry)
    const hemLight = bell(hem, 0.011).mul(2.75).add(bell(hem, 0.052).mul(0.86))
    const edge = vec3(0.1, 1.74, 0.94).mul(hemLight).mul(gone(heat, flute.mul(0.21).add(0.53), 0.33))
    const lit = gone(heat, height.mul(0.42).add(flute.mul(0.52)).add(0.52), 0.24)
    const rays = smoothstep(-0.02, 0.066, hem).mul(smoothstep(0.06, 1.1, height).oneMinus()).mul(pleats.mul(1.79).add(0.51))
    const sky = mix(vec3(0.015, 1.45, 0.55), vec3(0.02, 0.62, 1.73), smoothstep(0.07, 0.36, height))
    return edge.add(mix(sky, vec3(0.99, 0.046, 2.25), smoothstep(0.28, 0.73, height)).mul(lit).mul(rays))
  })
}

export const designs: Record<TrailDesign, (ink: Ink) => void> = {
  gossamer,
  cinders,
  aurora,
}
