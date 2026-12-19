import type {TrailDesign} from './choice.ts'
import type Ink from './Ink.ts'
import type {Scalar} from './Ink.ts'
import type {Node} from 'three/webgpu'

import {abs, cameraPosition, cameraWorldMatrix, cos, cross, float, floor, fract, hash, mix, mx_noise_float, sin, smoothstep, step, vec2, vec3, vec4} from 'three/tsl'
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
/** A band of glowing gas with dark lanes of dust and hundreds of twinkling stars. The gas fades first, then the stars wink out one by one, the brightest last. */
function milkyWay(ink: Ink) {
  ink.strip(0.4, ({meters, age, y}) => {
    const heat = age.mul(0.3).add(ink.dry)
    const warp = mx_noise_float(vec3(meters.mul(1.3), 0.5, ink.offset)).mul(0.06)
    const across = y.sub(warp)
    const clumps = mx_noise_float(vec3(meters.mul(3.4), across.mul(9), ink.offset.add(3))).mul(0.5).add(0.5)
    const core = bell(across, 0.06)
    const halo = bell(across, 0.16)
    // Lanes of dust darken the band along its middle.
    const lane = smoothstep(0.25, 0.75, mx_noise_float(vec3(meters.mul(2.6), across.mul(14), ink.offset.add(7))).mul(0.5).add(0.5)).mul(bell(across.add(0.015), 0.05))
    const gas = vec3(1.25, 0.95, 0.65).mul(core.mul(0.42)).add(mix(vec3(0.3, 0.45, 1.3), vec3(1, 0.35, 0.8), clumps).mul(halo.mul(clumps).mul(0.32)))
    const dimmed = gas.mul(lane.mul(0.8).oneMinus()).mul(gone(heat, clumps.mul(0.2).add(0.4), 0.25))
    // Stars by the hundred on two grids, thickest along the middle, each winking out at its own time, the brightest last.
    let stars: Node<'vec3'> = vec3(0)
    for (const [density, salt] of [[18, 0], [36, 51]] as const) {
      const grid = vec2(meters.mul(density), y.mul(density))
      const seed = hash(floor(grid.x).add(floor(grid.y).mul(1013)).add(ink.offset.mul(7)).add(salt))
      const bright = fract(seed.mul(41.3)).pow(3)
      const shown = step(seed, bell(y, 0.15).mul(0.4).add(0.08))
      const twinkle = sin(ink.clock.mul(fract(seed.mul(7.7)).mul(9).add(5)).add(seed.mul(60))).mul(0.3).add(0.7)
      const spot = fract(grid).sub(0.5).add(vec2(fract(seed.mul(3.1)), fract(seed.mul(5.7))).sub(0.5).mul(0.6)).length()
      const star = smoothstep(0.42, 0.06, spot.div(bright.mul(0.5).add(0.5))).mul(bright.mul(3.5).add(0.9)).mul(shown).mul(twinkle)
      const tint = mix(vec3(0.85, 0.95, 1.35), vec3(1.35, 1.1, 0.8), step(0.7, fract(seed.mul(13.1))))
      stars = stars.add(tint.mul(star).mul(gone(heat, bright.mul(0.35).add(0.62), 0.05)))
    }
    return dimmed.add(stars.mul(abs(y).mul(2).oneMinus().max(0).add(0.15)))
  })
}
/** A string of miniature suns. Each throws a four-point flare and a streak of blue light across clouds of glittering dust. */
function daybreak(ink: Ink) {
  ink.strip(0.13, ({age, y, meters}) => {
    const light = line(y, 0.006).add(bell(y, 0.032).mul(0.32))
    const waves = sin(meters.mul(14).sub(ink.clock.mul(16))).mul(0.34).add(0.66)
    return vec3(0.46, 1, 2.45).mul(light.mul(waves)).mul(gone(age.mul(0.4).add(ink.dry), float(0.67), 0.37))
  })
  ink.stamps(93, ({point, dice: [a, b]}, up) => {
    point.addScaledVector(up, (a - 0.5) * (0.067 + b ** 2 * 0.73))
  }, ({p, dice, age}) => {
    const rank = dice.z.pow(38)
    const heat = ink.dry.add(age.mul(0.31))
    const pulse = sin(dice.x.mul(41).add(ink.clock.mul(13))).mul(0.5).add(0.5)
    const w = rank.mul(0.72).add(0.029).mul(pulse.mul(0.5).add(0.65))
    const tall = rank.mul(-0.49).add(1)
    const shift = cameraWorldMatrix.mul(vec4(p.x.mul(w), p.y.mul(w).mul(tall), 0, 0)).xyz
    const spike = line(p.y, 0.011).mul(bell(p.x, 0.55)).mul(4.5)
    const sun = bell(p.length(), rank.mul(7).add(1).reciprocal().mul(0.29)).mul(3.2).add(bell(p.length(), 0.43).mul(0.19))
    const glint = line(p.x, 0.012).mul(bell(p.y, 0.39)).mul(2.6).add(bell(p.x.mul(p.y), 0.003).mul(bell(p.length(), 0.29)))
    const tint = mix(vec3(0.17, 0.6, 2.3), vec3(2.7, 0.93, 0.086), dice.w.pow(0.7))
    const light = tint.mul(sun.add(glint.mul(rank))).add(vec3(0.19, 0.48, 2.9).mul(spike.mul(rank)))
    return {
      shift,
      color: light.mul(pulse.mul(0.93).add(0.21)).mul(gone(heat, rank.mul(0.32).add(0.65), 0.25)),
    }
  })
}

export const designs: Record<TrailDesign, (ink: Ink) => void> = {
  gossamer,
  cinders,
  aurora,
  'milky-way': milkyWay,
  daybreak,
}
