import type {TrailDesign} from './choice.ts'
import type Ink from './Ink.ts'
import type {Scalar} from './Ink.ts'
import type {Node} from 'three/webgpu'

import {abs, asin, cameraPosition, cameraWorldMatrix, cos, cross, exp, float, floor, fract, hash, mix, mx_noise_float, sin, smoothstep, step, vec2, vec3, vec4} from 'three/tsl'
import {Vector3} from 'three/webgpu'

import {roll} from '../roll.ts'
import {jewels} from './choice.ts'
import {bell, line} from './Ink.ts'

const turn = Math.PI * 2
const gone = (age: Scalar, end: Scalar | number, span: number) => smoothstep(typeof end === 'number' ? end - span : end.sub(span), end, age).oneMinus()
/** Numbers the stamps of a stroke in the order they are laid down, starting over with each stroke, so several of them can make up one figure. */
function counter() {
  let before = Infinity
  let index = 0
  return (meters: number) => {
    index = meters < before ? 0 : index + 1
    before = meters
    return index
  }
}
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
/** A comet’s two tails. Needles of blue ions stream straight back, knotted and pulsing, while golden dust peels away in curved striae. */
function perihelion(ink: Ink) {
  ink.strip(0.45, ({meters, age, y}) => {
    const flow = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry)
    const spine = y.add(age.mul(0.15))
    let rays: Node<'float'> = float(0)
    for (let i = 0; i < 6; i++) {
      const kink = sin(flow.mul(4.1 + i).sub(ink.clock.mul(7 - i))).mul(0.01).add(sin(flow.mul(13 - i).add(i * 2)).mul(0.004))
      const ray = spine.sub(age.pow(0.7).mul((i - 2.5) * 0.036)).add(kink.mul(age.add(0.2)))
      const knots = mx_noise_float(vec3(flow.mul(5.5).add(ink.clock.mul(6)), i * 3.7, ink.offset)).mul(0.9).add(0.72).max(0.08)
      rays = rays.add(line(ray, 0.0038).mul(knots))
    }
    const ions = vec3(0.13, 0.72, 2.9).mul(rays.mul(1.5).add(bell(spine, 0.055).mul(0.26))).mul(gone(heat, 0.76, 0.32))
    // The dust fans out on one side only, combed into striae by the sun.
    const u = y.sub(age.mul(0.02)).div(age.mul(0.44).add(0.035))
    const fan = smoothstep(-0.04, 0.16, u).mul(smoothstep(1, 0.28, u))
    const comb = mx_noise_float(vec3(flow.mul(15).add(y.mul(27)), u.mul(1.3), ink.offset)).mul(0.62).add(0.55).max(0).pow(1.7)
    const grain = mx_noise_float(vec3(flow.mul(46).add(y.mul(80)), y.mul(24), 3)).mul(0.5).add(0.75)
    const dust = mix(vec3(2.7, 1.62, 0.62), vec3(1.55, 0.36, 0.07), u.saturate()).mul(fan.mul(comb).mul(grain)).mul(gone(heat, comb.mul(0.2).add(0.6), 0.3))
    const coma = vec3(1.2, 2.5, 2.1).mul(bell(age, 0.03).mul(bell(y, 0.05)).mul(1.7))
    return ions.add(dust.mul(1.7)).add(coma)
  })
  ink.stamps(64, ({point, dice: [a, b]}, up) => {
    point.addScaledVector(up, b ** 1.7 * 0.34 - 0.02 - a * 0.04)
  }, ({p, dice, age}) => {
    const heat = age.mul(0.35).add(ink.dry)
    const flicker = sin(dice.z.mul(60).add(ink.clock.mul(17))).mul(0.45).add(0.6)
    const rank = dice.w.pow(5)
    const size = rank.mul(0.034).add(0.0085)
    const ice = bell(p.length(), 0.3).mul(3).add(bell(p.x.mul(p.y), 0.012).mul(bell(p.length(), 0.42)).mul(rank).mul(3))
    return {
      shift: cameraWorldMatrix.mul(vec4(p.mul(size), 0, 0)).xyz,
      color: mix(vec3(2.4, 1.5, 0.66), vec3(0.7, 1.6, 2.6), dice.x).mul(ice).mul(flicker).mul(gone(heat, dice.w.mul(0.32).add(0.62), 0.2)),
    }
  })
}
/** how many sparks make up one branch of the willow, each a little later on the same way down */
const chain = 16
/** how many branches hang off each meter */
const branches = 42
/** A golden willow shell. Thousands of glitter stars hang off the stroke in long strands, droop under their own weight and crackle out. */
function kamuro(ink: Ink) {
  ink.strip(0.05, ({age, y}) => vec3(3.2, 1.75, 0.55).mul(line(y, 0.005).add(bell(y, 0.017).mul(0.4))).mul(gone(age.mul(0.7).add(ink.dry), 0.5, 0.4)))
  const count = counter()
  ink.stamps(branches * chain, mark => {
    const {direction, meters, point} = mark
    const index = count(meters)
    const branch = Math.floor(index / chain)
    const root = (branch + 0.5) / branches
    point.addScaledVector(direction, root - meters)
    mark.meters = root
    mark.dice = [roll(branch, 31), roll(branch, 32), roll(branch, 33), index % chain / chain]
  }, ({p, dice, age, center, axis}) => {
    // Every strand is one shot: thrown out, slowed by the air and pulled down.
    const late = dice.w
    const time = age.mul(1.5).add(ink.dry.mul(0.6)).sub(late.mul(0.34))
    const flown = time.max(0)
    const outward = cross(axis, vec3(0, 1, 0)).normalize()
    const push = axis.mul(dice.x.sub(0.5).mul(1.3)).add(vec3(0, dice.y.mul(2.1).sub(0.45), 0)).add(outward.mul(dice.z.sub(0.5).mul(2.5)))
    const speed = exp(flown.mul(-3.2))
    const place = push.mul(speed.oneMinus().div(3.2)).sub(vec3(0, flown.pow2().mul(0.44), 0))
    const velocity = push.mul(speed).sub(vec3(0, flown.mul(0.88), 0))
    const heading = velocity.div(velocity.length().max(1e-4))
    const side = cross(cameraPosition.sub(center), heading).normalize()
    const length = velocity.length().mul(0.026).add(0.013)
    const flicker = sin(dice.x.mul(90).add(late.mul(57)).add(ink.clock.mul(31))).mul(0.5).add(0.5)
    const heat = age.mul(0.36).add(ink.dry)
    const crackle = step(0.93, sin(dice.y.mul(70).add(late.mul(131)).add(ink.clock.mul(53))).mul(0.5).add(0.5)).mul(smoothstep(0.2, 0.5, heat))
    const glow = bell(p.y, 0.4).mul(bell(p.x, 0.62))
    const gold = mix(vec3(3.3, 2.1, 0.86), vec3(2.1, 0.55, 0.07), late.add(flown.mul(0.5)).saturate())
    return {
      shift: place.add(heading.mul(p.x.mul(length))).add(side.mul(p.y).mul(0.0094)).mul(step(0, time)),
      color: gold.mul(glow).mul(flicker.mul(1.5).add(0.75)).mul(late.mul(-0.72).add(1)).add(vec3(5, 4.6, 3.8).mul(crackle.mul(glow))).mul(gone(heat, dice.z.mul(0.24).sub(late.mul(0.14)).add(0.76), 0.17)),
    }
  })
}
/** A comb jelly of the deep. Rows of beating cilia send rainbows racing down a glass body, and the dark water answers with sparks of blue. */
function abyssal(ink: Ink) {
  ink.strip(0.36, ({age, meters, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.32).add(ink.dry)
    const swim = sin(x.mul(4.4).sub(ink.clock.mul(3.1)))
    const breadth = sin(x.mul(7.1).sub(ink.clock.mul(5))).mul(0.026).add(sin(x.mul(2.3)).mul(0.03)).add(0.205)
    const k = y.sub(swim.mul(0.045)).div(breadth)
    const body = smoothstep(1.02, 0.97, abs(k))
    const around = asin(k.clamp(-0.999, 0.999))
    const depth = cos(around)
    let combs: Node<'vec3'> = vec3(0)
    for (let i = 0; i < 4; i++) {
      const row = around.sub((i - 1.5) * 0.72).sub(sin(x.mul(1.7)).mul(0.24))
      const plate = bell(fract(x.mul(30).add(sin(ink.clock.mul(9).sub(x.mul(9)).add(i)).mul(0.24))).sub(0.5), 0.21)
      const wave = fract(x.mul(1.55).sub(ink.clock.mul(1.35)).add(i * 0.21))
      const hue = cos(vec3(0, 2.1, 4.2).add(wave.mul(turn)).add(age.mul(4))).mul(0.5).add(0.5).pow(1.5)
      combs = combs.add(hue.mul(bell(row, 0.105).mul(plate)).mul(bell(wave.sub(0.5), 0.27).mul(6.4).add(0.8)))
    }
    const veins = abs(mx_noise_float(vec3(x.mul(6), around.mul(3), ink.clock.mul(0.7))))
    // Glass shows where it curves away from the eye.
    const glass = vec3(0.025, 0.24, 0.95).mul(depth.oneMinus().pow(2.2).mul(2).add(0.16)).add(vec3(0.42, 0.06, 0.95).mul(bell(veins, 0.05).mul(0.34).mul(depth)))
    const rim = vec3(0.16, 0.95, 2.1).mul(line(abs(k).sub(0.985), 0.02).mul(1.5))
    const gut = vec3(1.5, 0.3, 0.75).mul(bell(k.add(swim.mul(0.2)), 0.085).mul(0.75))
    return glass.add(gut).add(rim).mul(gone(heat, 0.64, 0.32)).add(combs.mul(gone(heat, sin(x.mul(9)).mul(0.08).add(0.8), 0.2))).mul(body)
  })
  ink.stamps(105, ({point, dice: [a, b]}, up) => {
    point.addScaledVector(up, (a - 0.5) * 0.92)
    point.y += (b - 0.5) * 0.2
  }, ({p, dice, age, meters}) => {
    const heat = age.mul(0.32).add(ink.dry)
    const shock = fract(meters.mul(0.7).sub(ink.clock.mul(1.35)).add(abs(dice.x.sub(0.5)).mul(0.9)))
    const lit = bell(shock.sub(0.4), 0.1).mul(3.4).add(0.26)
    const size = dice.z.pow(4).mul(0.028).add(0.0095)
    const drift = vec3(sin(ink.clock.mul(2).add(dice.w.mul(20))), cos(ink.clock.mul(1.7).add(dice.y.mul(20))), sin(ink.clock.mul(1.3).add(dice.x.mul(9)))).mul(0.018)
    const d = p.length()
    return {
      shift: cameraWorldMatrix.mul(vec4(p.mul(size), 0, 0)).xyz.add(drift),
      color: mix(vec3(0.05, 0.5, 2.8), vec3(0.1, 2.1, 1.8), dice.w).mul(bell(d, 0.24).mul(2.6).add(bell(d, 0.55).mul(0.3))).mul(lit).mul(gone(heat, dice.y.mul(0.3).add(0.62), 0.16)),
    }
  })
}

export const designs: Record<TrailDesign, (ink: Ink) => void> = {
  gossamer,
  cinders,
  aurora,
  'milky-way': milkyWay,
  daybreak,
  perihelion,
  kamuro,
  abyssal,
}
