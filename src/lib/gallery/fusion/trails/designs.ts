import type {TrailDesign} from './choice.ts'
import type Ink from './Ink.ts'
import type {Scalar} from './Ink.ts'
import type {Light} from './nodes.ts'

import {abs, cameraWorldMatrix, cos, cross, exp, float, floor, fract, hash, mix, sin, smoothstep, step, varying, vec2, vec3, vec4} from 'three/tsl'

import {orbNoise} from '#src/orbs/lib/noise.ts'
import {noise, ridge, spectral, unit} from '#src/portal_rings/lib/patterns.ts'

import {roll} from '../roll.ts'
import {jewels} from './choice.ts'
import {arrow, coma, ice} from './comet.ts'
import {bell, line} from './Ink.ts'
import {aside, counter, drawn, facing, gone, misted, only, pen, scattered, slowly, thrown, turn} from './nodes.ts'

/** how many threads the wind takes along */
const threads = 15
/** Filandre, as the French call the gossamer of fall days, on which young spiders sail off on the wind. The threads leave the ingredient as one braid, then drift apart in long waves, and like real spider silk each only lights up where it lies right to the sun, so glints slide along them. */
function filandre(ink: Ink) {
  ink.strip(0.48, ({meters, age, y}) => {
    const heat = age.mul(0.36).add(ink.dry).toVar()
    const x = meters.add(ink.offset)
    const thread = pen(y.fwidth(), 0.0031)
    const drifted = smoothstep(0.06, 1, age.mul(0.85).add(ink.dry.mul(0.45))).toVar()
    const reach = drifted.mul(0.3).add(0.012).toVar()
    const sun = sin(x.mul(0.8).add(ink.clock.mul(2.2))).mul(0.6)
    let light: Light = vec3(0)
    let shine: Scalar = float(0)
    for (let index = 0; index < threads; index++) {
      const own = (salt: number) => roll(index, salt)
      const [slow, fast] = [1 + own(64) * 1.2, 2.8 + own(65) * 2.4]
      const a = x.mul(slow).add(ink.clock.mul(0.7 + own(66))).add(own(67) * 40)
      const b = x.mul(fast).sub(ink.clock.mul(1.4)).add(own(68) * 40)
      const braid = sin(x.mul(5.6).add(index % 3 * turn / 3)).mul(0.078).mul(drifted.oneMinus())
      const d = y.sub(braid).sub(sin(a).mul(0.66).add(sin(b).mul(0.34)).mul(reach)).toVar()
      const slope = cos(a).mul(slow * 0.66).add(cos(b).mul(fast * 0.34))
      const glint = bell(slope.sub(sun), 0.55)
      const held = gone(heat, 0.56 + own(69) * 0.4, 0.12)
      const silk = thread(d).mul(held).toVar()
      light = light.add(vec3(...jewels[index % 3]).mul(silk.mul(glint.mul(2.7).add(0.85)).add(bell(d, 0.013).mul(glint.mul(0.9).add(0.16)).mul(held).mul(0.34))))
      shine = shine.add(silk.mul(glint.pow(3)))
    }
    return light.mul(1.2).add(vec3(2.3, 2.15, 1.8).mul(shine).mul(0.4))
  })
}
/** how many streaks make up a spark: itself and the twigs it bursts into */
const prongs = 5
/** how many sparks fly off each meter */
const shots = 170
/** Steel on a grindstone. Long white-hot sparks shoot off in sheaves, bend under their weight and burst into little bushes, and the stroke goes on spitting them out for as long as it glows. */
function flint(ink: Ink) {
  ink.strip(0.12, ({meters, age, y}) => {
    const hot = age.mul(0.5).add(ink.dry.mul(1.1))
    const ragged = y.add(noise(vec3(meters.mul(9), y.mul(14), ink.offset)).mul(0.013))
    const embers = unit(noise(vec3(meters.mul(6.5), 3, ink.offset)).mul(1.7))
    return mix(vec3(4, 2.7, 1.25), vec3(2.5, 0.42, 0.04), hot.mul(1.5).saturate()).mul(line(ragged, 0.0085)).add(vec3(2.6, 0.46, 0.03).mul(bell(ragged, 0.034)).mul(0.85)).mul(embers.mul(0.75).add(0.4)).mul(gone(hot, embers.mul(0.42).add(0.42), 0.36))
  })
  const count = counter()
  ink.stamps(shots * prongs, mark => {
    const {direction, meters, point} = mark
    const index = count(meters)
    const shot = Math.floor(index / prongs)
    const root = (shot + roll(shot, 40)) / shots
    point.addScaledVector(direction, root - meters)
    mark.meters = root
    mark.dice = [roll(shot, 41), roll(shot, 42), roll(shot, 43), index % prongs / prongs]
  }, ({p, dice, age, center, axis}) => {
    const prong = dice.w.mul(prongs)
    const stem = step(prong, 0.5)
    // Half of them fly right away, the others later and later.
    const late = hash(dice.x.mul(977).add(dice.y.mul(3313))).sub(0.36).max(0).mul(1.3)
    const time = age.mul(1.35).add(ink.dry.mul(0.55)).sub(late)
    const burst = dice.z.mul(0.3).add(0.16)
    const heading = dice.y.mul(turn)
    const side = aside({
      axis,
      center,
    })
    const above = side.cross(axis)
    // Off the wheel they go in a flat sheaf, the fast ones the straightest.
    const force = dice.x.pow(1.6).mul(2.5).add(0.6)
    const push = side.mul(cos(heading).mul(0.8)).add(above.mul(sin(heading).mul(0.8))).add(axis.mul(dice.x.mul(1.1).add(0.2))).mul(force)
    const flight = (at: Scalar) => {
      const {far, speed} = thrown(at, 2.1)
      return {
        place: push.mul(far).sub(vec3(0, at.pow2().mul(0.95), 0)),
        velocity: push.mul(speed).sub(vec3(0, at.mul(1.9), 0)),
      }
    }
    const own = flight(time.clamp(0, burst))
    const since = time.sub(burst).max(0)
    const twig = scattered(dice.x.mul(9173).add(prong.mul(37)).add(dice.y.mul(3371))).mul(2.2).add(own.velocity.mul(0.34))
    const {far, speed} = thrown(since, 9)
    const place = own.place.add(twig.mul(far).mul(stem.oneMinus()))
    const velocity = mix(twig.mul(speed), own.velocity, stem)
    const pace = velocity.length().max(1e-3)
    const length = mix(pace.mul(0.03).add(0.006), pace.mul(0.1).add(0.014).min(time.max(0).mul(pace).mul(0.55).add(0.004)), stem)
    const shown = mix(step(1e-4, since).mul(gone(since, 0.26, 0.18)), gone(since, 0.03, 0.03), stem).mul(step(0, time))
    const heat = mix(since.mul(5), time.mul(1.4), stem)
    const tint = mix(vec3(5.6, 3.7, 1.5), vec3(3, 0.6, 0.04), heat.saturate())
    // Hot at its head, which it runs ahead of its own light with.
    const glow = bell(p.y, 0.42).mul(smoothstep(-1, 0.75, p.x)).mul(smoothstep(1, 0.85, p.x))
    return {
      shift: place.add(drawn(p, center, velocity.div(pace), length, mix(float(0.0066), float(0.0084), stem))),
      color: tint.mul(glow).mul(shown).mul(gone(age.mul(0.4).add(ink.dry), 0.92, 0.3)),
    }
  })
}
/** The Milky Way through a big telescope: golden star clouds torn open by the dark lanes the band’s Great Rift is named after, rose nebulae along them, and ever finer stars. The gas billows away, and the stars stay behind and wink out one by one. */
function greatRift(ink: Ink) {
  ink.strip(0.48, ({meters, age, y}) => {
    const heat = age.mul(0.3).add(ink.dry)
    const {across, thick} = misted(ink, meters, y, heat, {
      from: 0.26,
      stir: 0.08,
      wide: 0.7,
    })
    const waves = slowly(2, index => noise(vec3(meters.mul(1.1 - index * 0.3), 0.5 + index * 0.5, ink.offset)))
    const middle = across.sub(waves(0).mul(0.07))
    const swell = unit(waves(1).mul(1.8))
    const band = bell(middle, swell.mul(0.075).add(0.055))
    const halo = bell(middle, swell.mul(0.08).add(0.15)).toVar()
    // Both are drawn along the tile at a slant, or it would soon show that it repeats.
    const clouds = orbNoise(vec3(meters.mul(3.3), middle.mul(9), ink.offset.add(meters.mul(0.31))))
    const knots = orbNoise(vec3(meters.mul(6.6).add(2.4), middle.mul(18), ink.offset.add(meters.mul(0.47))))
    const cloud = unit(clouds.x.add(knots.x.mul(0.5)).mul(1.6))
    const rose = smoothstep(0.62, 0.86, unit(knots.y.mul(1.5))).mul(bell(middle, 0.085))
    // The lanes wind along the middle and send out fine crooked arms.
    const still = vec3(meters.mul(2.3), middle.mul(9), ink.offset.add(meters.mul(0.23)).add(7))
    const torn = still.add(orbNoise(still.mul(1.1)).xyz.mul(0.42))
    const branches = orbNoise(torn.mul(2).add(2.4))
    const lane = smoothstep(-0.04, 0.2, orbNoise(torn).x.add(branches.y.mul(0.5)).add(orbNoise(torn.mul(4).add(4.7)).z.mul(0.25))).mul(bell(middle.add(0.012), 0.105))
    const arms = ridge(branches.w, 7).mul(bell(middle, 0.15)).mul(0.6)
    // Stars too faint to tell apart make the light grainy.
    const grain = unit(orbNoise(vec3(meters.mul(61), middle.mul(63), meters.mul(5.3))).x.mul(1.6)).mul(1.55)
    const gas = vec3(1.75, 0.82, 0.2).mul(band.mul(cloud.pow(1.6).mul(1.5).add(0.14)).mul(grain)).add(mix(vec3(0.12, 0.34, 1.9), vec3(0.95, 0.3, 1.5), cloud).mul(halo.mul(cloud.pow(2)).mul(1.25)).mul(grain.mul(0.6).add(0.4))).add(vec3(2.6, 0.12, 0.42).mul(rose).mul(1.25))
    const dimmed = only(halo.mul(thick), gas.mul(lane.mul(0.95).oneMinus()).mul(arms.oneMinus()).mul(thick))
    let stars: Light = vec3(0)
    for (const [density, salt, shine] of [[17, 0, 1.25], [34, 51, 0.95], [68, 93, 0.75]] as const) {
      const grid = vec2(meters.mul(density), y.mul(density))
      const seed = hash(floor(grid.x).add(floor(grid.y).add(200).mul(1013)).add(ink.offset.mul(7)).add(salt))
      const bright = fract(seed.mul(41.3)).pow(4)
      const shown = step(seed, bell(y, 0.16).mul(0.42).add(0.05))
      const twinkle = sin(ink.clock.mul(fract(seed.mul(7.7)).mul(9).add(5)).add(seed.mul(60))).mul(0.25).add(0.8)
      const spot = fract(grid).sub(0.5).add(vec2(fract(seed.mul(3.1)), fract(seed.mul(5.7))).sub(0.5).mul(0.6)).length()
      const star = smoothstep(0.4, 0.04, spot.div(bright.mul(0.6).add(0.4))).mul(bright.mul(4.5).add(0.45)).mul(shown).mul(twinkle)
      const tint = mix(mix(vec3(0.7, 0.9, 1.6), vec3(1.2, 1.15, 1.1), fract(seed.mul(13.1))), vec3(1.7, 0.95, 0.5), step(0.76, fract(seed.mul(23.9))))
      stars = stars.add(tint.mul(star).mul(shine).mul(gone(heat, bright.mul(0.32).add(fract(seed.mul(31.7)).mul(0.2)).add(0.48), 0.05)))
    }
    return dimmed.add(stars.mul(abs(y).mul(1.9).oneMinus().max(0).add(0.1)))
  })
  // A few stand out, with the fine spikes a telescope gives them.
  ink.stamps(7, () => {}, ({p, dice, age, center, axis}) => {
    const heat = age.mul(0.3).add(ink.dry)
    const rank = dice.z.pow(3)
    const size = rank.mul(0.075).add(0.03)
    const d = p.length()
    const spikes = line(p.y, 0.014).mul(bell(p.x, 0.4)).add(line(p.x, 0.014).mul(bell(p.y, 0.4)))
    return {
      shift: aside({
        axis,
        center,
      }).mul(dice.x.sub(0.5).mul(0.42)).add(facing(p.mul(size))),
      color: mix(vec3(0.75, 1.05, 2.1), vec3(2.2, 1.35, 0.7), step(0.6, dice.w)).mul(bell(d, 0.09).mul(4.5).add(bell(d, 0.24).mul(0.3)).add(spikes.mul(1.7))).mul(sin(ink.clock.mul(7).add(dice.w.mul(30))).mul(0.16).add(0.86)).mul(gone(heat, rank.mul(0.2).add(0.76), 0.08)),
    }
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
/** An annular eclipse, when the moon is too far away to cover the sun and leaves a ring of fire. The ring runs along like a stroke of the brush in molten gold, swelling here and thin as a hair there, where the mountains of the moon break it up into beads, with fine red flames all along it and golden stars. */
function ringOfFire(ink: Ink) {
  ink.strip(0.42, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry).toVar()
    const swell = slowly(1, () => noise(vec3(x.mul(1.7), 2, 0)))(0)
    const swelling = unit(swell.mul(2.1)).pow(1.6)
    const thick = swelling.mul(0.017).add(0.0022).mul(smoothstep(0.95, 0.3, heat).mul(0.85).add(0.15)).toVar()
    const rough = orbNoise(vec3(x.mul(15), 6.5, x.mul(0.4)))
    const valley = unit(rough.x.mul(1.9)).toVar()
    // Only where it is thin do the mountains reach all the way across, and as it goes, everywhere.
    const whole = smoothstep(0, 0.12, swelling.mul(2.2).add(valley.mul(1.25)).sub(0.62).sub(heat.mul(0.55).sub(0.1).max(0).mul(2.6)))
    const out = abs(y).toVar()
    const soft = y.fwidth().mul(0.7).max(9e-4)
    const inside = smoothstep(soft, soft.negate(), out.sub(thick))
    // The sun is darker and redder toward its edge.
    const core = out.div(thick).pow2().oneMinus().max(0).sqrt()
    const gold = mix(vec3(3.4, 1.15, 0.12), vec3(5, 3.7, 1.7), core).mul(inside)
    const glare = vec3(2.7, 0.95, 0.14).mul(bell(out, thick.add(0.014)).mul(0.62).add(bell(out, 0.055).mul(0.13)))
    const side = step(0, y)
    const swept = x.add(out.mul(2.2)).add(side.mul(3.1))
    const tongues = orbNoise(vec3(swept.mul(3.1), side.mul(3).add(1.5), ink.clock.mul(0.8)))
    const hairs = orbNoise(vec3(swept.mul(13), side.mul(3), out.mul(3.4).sub(ink.clock.mul(1.2))))
    const reach = unit(tongues.x.mul(2)).pow(2.4).mul(0.15).add(0.014)
    const flames = exp(out.sub(thick).max(0).div(reach).negate()).mul(ridge(hairs.x, 4).mul(0.95).add(0.12)).mul(smoothstep(thick.mul(0.4), thick.add(0.008), out)).mul(gone(heat, tongues.y.mul(0.16).add(0.5), 0.26))
    const fire = mix(vec3(3, 1.2, 0.16), vec3(1.7, 0.1, 0.2), smoothstep(0.01, 0.13, out))
    return gold.add(glare).mul(whole).add(fire.mul(flames).mul(1.3)).mul(gone(heat, valley.mul(0.24).add(0.84), 0.12))
  })
  const rim: Light = ink.uniforms.rim.rgb
  // The diamonds of the ring.
  ink.stamps(1, () => {}, ({p, dice, age}) => {
    const heat = age.mul(0.38).add(ink.dry)
    const flash = smoothstep(0, 0.06, age).mul(sin(ink.clock.mul(6).add(dice.x.mul(30))).mul(0.26).add(0.78))
    const d = p.length()
    const spikes = line(p.y, 0.0055).mul(bell(p.x, 0.42)).add(line(p.x, 0.0055).mul(bell(p.y, 0.34)))
    return {
      shift: facing(p.mul(dice.z.pow(2).mul(0.42).add(0.24)).mul(flash).mul(0.92)),
      color: vec3(4, 2.5, 0.95).mul(bell(d, 0.055).mul(3.4).add(bell(d, 0.15).mul(0.5)).add(spikes.mul(2.8))).add(rim.mul(bell(d, 0.4).mul(0.12))).mul(gone(heat, dice.w.mul(0.16).add(0.8), 0.1)),
    }
  })
}
/** how many grains of glitter make up one strand of the brocade, each a little later on the same way down */
const links = 16
/** how many strands hang off each meter */
const strands = 54
/** Nishiki kamuro, the brocade crown, the grandest of the golden willows. Every strand is a string of glitter that is flung out wide, hangs in the air and sinks swaying, and the silver tips strobe long after the gold has gone out. */
function nishiki(ink: Ink) {
  ink.strip(0.14, ({meters, age, y}) => {
    const heat = age.mul(0.6).add(ink.dry)
    const smoke = unit(noise(vec3(meters.mul(5), y.mul(16), ink.clock.mul(1.1))).mul(1.7))
    return vec3(3.6, 2.2, 0.8).mul(line(y, 0.005)).add(vec3(1.2, 0.36, 0.06).mul(bell(y, 0.05)).mul(smoke).mul(0.7)).mul(gone(heat, 0.55, 0.4))
  })
  const count = counter()
  ink.stamps(strands * links, mark => {
    const {direction, meters, point} = mark
    const index = count(meters)
    const strand = Math.floor(index / links)
    const root = (strand + roll(strand, 70)) / strands
    point.addScaledVector(direction, root - meters)
    mark.meters = root
    mark.dice = [roll(strand, 71), roll(strand, 72), roll(strand, 73), index % links / links]
  }, ({p, dice, age, center, axis, meters}) => {
    const late = dice.w
    // The grains of a strand come loose at random, not like beads on a string.
    const loose = hash(dice.x.mul(5003).add(late.mul(733)).add(dice.y.mul(211)))
    const time = age.mul(1.75).add(ink.dry.mul(0.8)).sub(late.mul(0.34)).sub(loose.mul(0.05))
    const flown = time.max(0)
    const outward = cross(axis, vec3(0, 1, 0)).normalize()
    // A wide dome above the stroke and a thinner skirt below it.
    const angle = dice.y.mul(turn)
    const push = outward.mul(cos(angle).mul(1.55)).add(vec3(0, sin(angle).mul(1.1).add(0.6), 0)).add(axis.mul(dice.x.sub(0.45).mul(2.1))).mul(dice.z.pow(0.6).mul(1.05).add(0.3))
    const {far, speed} = thrown(flown, 2.6)
    const breeze = vec3(sin(ink.clock.mul(1.7).add(meters.mul(1.3))), 0, cos(ink.clock.mul(1.3).add(meters.mul(1.9)))).mul(flown.pow2()).mul(0.12)
    const place = push.mul(far).sub(vec3(0, flown.pow2().mul(0.46), 0)).add(breeze).add(scattered(loose.mul(9001)).mul(flown.mul(0.05).add(0.004)))
    const velocity = push.mul(speed).sub(vec3(0, flown.mul(0.92), 0))
    const pace = velocity.length().max(1e-4)
    const heat = age.mul(0.36).add(ink.dry)
    const tip = step(late, 0.01)
    const strobe = step(0.3, sin(ink.clock.mul(dice.x.mul(17).add(38)).add(dice.z.mul(60)))).mul(smoothstep(0.12, 0.26, heat))
    const glitter = unit(sin(loose.mul(200).add(ink.clock.mul(loose.mul(18).add(17))))).pow(2).mul(1.7).add(0.45)
    const glow = bell(p.y, 0.4).mul(bell(p.x, 0.55))
    const gold = mix(vec3(4.2, 2.6, 0.9), vec3(2.5, 0.55, 0.04), late.mul(0.55).add(flown.mul(0.62)).saturate())
    const silver = vec3(3.6, 4.1, 5.2).mul(strobe.mul(1.3).add(0.22))
    return {
      shift: place.add(drawn(p, center, velocity.div(pace), mix(pace.mul(0.022).add(0.011), float(0.021), tip), mix(float(0.0088), float(0.021), tip))).mul(step(0, time)),
      color: mix(gold.mul(glitter).mul(late.mul(-0.8).add(1)), silver, tip.mul(smoothstep(0.1, 0.2, heat))).mul(glow).mul(gone(heat, dice.z.mul(0.24).sub(late.mul(0.16)).add(tip.mul(0.08)).add(0.78), 0.17)),
    }
  })
}
const rainbow = (phase: Scalar): Light => cos(vec3(0, 2.1, 4.2).add(phase.mul(turn))).mul(0.5).add(0.5).pow(2.4)
/** The girdle of Venus, a comb jelly drawn out into a ribbon of living glass. It snakes along and folds over itself, and rainbows race down the combs on both of its hems. */
function cestum(ink: Ink) {
  ink.strip(0.42, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry)
    const {across, thick} = misted(ink, meters, y, heat, {
      from: 0.4,
      stir: 0.05,
      wide: 0.7,
    })
    let light: Light = vec3(0)
    // Its front and what shows through of the fold behind it.
    for (const [index, bright] of [1, 0.5].entries()) {
      const swim = sin(x.mul(2.9 + index * 0.7).sub(ink.clock.mul(4.2)).add(index * 2.4))
      const open = cos(x.mul(1.9 + index * 0.6).sub(ink.clock.mul(2.7)).add(index * 1.7)).mul(0.36).add(0.64)
      const half = open.mul(0.165)
      const k = across.sub(swim.mul(0.075)).div(half)
      const inside = smoothstep(1.02, 0.98, k.abs())
      const hem = k.abs().sub(0.9).mul(half)
      const wave = fract(x.mul(1.15).sub(ink.clock.mul(1.7)).add(step(0, k).mul(0.37)).add(index * 0.5))
      const plates = bell(fract(x.mul(34).add(k.mul(1.2))).sub(0.5), 0.24)
      const combs = rainbow(wave.add(age.mul(0.6))).mul(bell(hem, 0.0105)).mul(plates.mul(1.2).add(0.16)).mul(bell(wave.sub(0.5), 0.26).mul(9).add(1.3))
      // Muscle fibers run lengthwise and cross in fine lozenges.
      const fibers = ridge(sin(x.mul(9).add(k.mul(13))), 12).add(ridge(sin(x.mul(9).sub(k.mul(13))), 12)).mul(0.13)
      const canals = line(k.mul(half), 0.0032).mul(1.4).add(line(k.abs().sub(0.42).mul(half), 0.0024).mul(0.6))
      const pulse = bell(fract(x.mul(0.8).add(ink.clock.mul(1.1))).sub(0.5), 0.12)
      const sheen = open.reciprocal().sub(0.8).mul(0.16).add(k.pow2().pow2().mul(0.32)).add(0.05)
      const glass = vec3(0.05, 0.33, 1.6).mul(sheen.add(fibers)).add(vec3(0.75, 0.25, 1.5).mul(canals.mul(pulse.mul(1.7).add(0.35))))
      const rim = vec3(0.24, 1.15, 2.2).mul(line(k.abs().sub(0.985).mul(half), 0.0026)).mul(0.95)
      light = light.add(glass.add(rim).mul(inside).add(combs.mul(smoothstep(1.12, 1, k.abs()))).mul(bright))
    }
    return light.mul(thick).mul(1.25)
  })
  ink.stamps(44, () => {}, ({p, dice, age, center, axis}) => ({
    shift: aside({
      axis,
      center,
    }).mul(dice.x.sub(0.5).mul(0.72)).add(vec3(0, sin(ink.clock.mul(2).add(dice.w.mul(20))).mul(0.02), 0)).add(facing(p.mul(dice.z.pow(5).mul(0.012).add(0.0065)))),
    color: mix(vec3(0.1, 0.62, 2.6), vec3(0.2, 1.9, 1.9), dice.w).mul(bell(p.length(), 0.33)).mul(sin(ink.clock.mul(4).add(dice.w.mul(50))).mul(0.5).add(0.55)).mul(gone(age.mul(0.4).add(ink.dry), dice.z.mul(0.3).add(0.5), 0.2)),
  }))
}
/** how many filaments each of the three strands is twisted from */
const plies = 6
/** what the yarn is dipped in, one after another */
const dyes = [[2.5, 0.08, 0.85], [0.5, 0.18, 2.6], [0.02, 1.45, 1.4]] as const
/** Ikat, yarn that is tied off and dyed in sections before it is woven. Three strands, each twisted from six filaments, are braided tight behind the ingredient. Every filament runs from magenta through violet to turquoise and back, a little earlier or later than the one next to it, so the colors feather into each other, and no two strands have the same one where they cross. Further back they come untwisted, drift apart and burn through one by one. */
function ikat(ink: Ink) {
  const [first, second, third] = dyes.map(dye => vec3(...dye))
  ink.strip(0.36, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = ink.dry.add(age.mul(0.34)).toVar()
    const spin = meters.mul(4.7).add(ink.offset).add(sin(meters.mul(2.6)).mul(0.45))
    const weave = sin(meters.mul(2.3).add(ink.offset)).mul(0.03).add(0.116)
    const untwisted = smoothstep(0.05, 0.8, heat).toVar()
    const thread = pen(y.fwidth(), 0.0022)
    const wear = slowly(3, index => noise(vec3(meters.mul(3.1), index + 0.35, ink.offset)))
    let light: Light = vec3(0)
    for (let strand = 0; strand < 3; strand++) {
      const phase = spin.add(strand * turn / 3)
      const near = cos(phase).mul(0.5).add(0.5)
      const d = y.sub(sin(phase).mul(weave)).toVar()
      let yarn: Light = vec3(0)
      for (let ply = 0; ply < plies; ply++) {
        const own = (salt: number) => roll(strand * plies + ply, salt)
        const twist = meters.mul(27).add(ply * turn / plies + strand)
        const open = untwisted.mul(0.02 + own(61) * 0.045).add(0.011)
        const drift = sin(meters.mul(2.2 + own(62) * 4).add(own(62) * 40)).mul(untwisted).mul(0.06)
        const off = d.sub(sin(twist).mul(open)).sub(drift).toVar()
        const at = fract(x.mul(0.46).add(strand / 3 + own(71) * 0.13)).mul(3)
        const dye = mix(mix(mix(first, second, smoothstep(0.7, 1, at)), third, smoothstep(1.7, 2, at)), first, smoothstep(2.7, 3, at))
        yarn = yarn.add(dye.mul(thread(off).mul(cos(twist).mul(0.54).add(0.972)).add(bell(off, 0.011).mul(0.09))).mul(gone(heat, wear(strand).mul(0.2).add(0.5 + own(61) * 0.42), 0.14)))
      }
      light = light.add(yarn.mul(near.pow2().mul(2.2).add(1.1)))
    }
    return light
  })
}
/** Vela, Latin for sails and for curtains: northern lights that really hang in the room. Hundreds of fine rays to the meter stand side by side along a hem that winds to and fro like a river, so its folds lie over each other and light up wherever one looks along the cloth, and slow waves travel through them. The rays reach up unevenly, so the curtain ends in a ragged edge. In the end its folds go slack, every ray grows wide and soft, and all of them run into a mist in the curtain’s own colors that thins away in patches. */
function vela(ink: Ink) {
  ink.stamps(400, () => {}, ({p, dice, age, center, axis, meters}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.22).add(ink.dry)
    const mist = smoothstep(0.2, 0.82, heat)
    const up = aside({
      axis,
      center,
    })
    const deep = up.cross(axis)
    // Wide folds and narrow ones, none like the next, with a frill of little ones within them, which only cloth as thin as this has.
    const sway = varying(x.mul(6.2).sub(ink.clock.mul(1.6)).add(sin(x.mul(2.1).add(ink.clock.mul(0.8))).mul(1.5)))
    const frill = varying(x.mul(16.74).add(ink.clock.mul(2.08)))
    const width = varying(noise(vec3(x.mul(1.3), 7, 0)).mul(0.06325).add(0.115))
    const bow = cos(sway)
    // It runs back on itself on its way from one bow to the next, twice in each wave.
    const foot = up.mul(bow.mul(0.058).add(sin(frill).mul(0.007))).add(axis.mul(sin(sway.mul(2)).mul(width).add(sin(frill).mul(0.012)))).add(deep.mul(bow.mul(0.14)))
    const hem = sin(x.mul(3.8)).mul(0.02).sub(0.17).add(mist.mul(0.03))
    const flute = varying(noise(vec3(x.mul(17), 3.8, 1.1)))
    const fine = varying(noise(vec3(x.mul(47), 2.3, 5.5)))
    const bright = varying(fine.mul(0.5).add(flute.mul(0.74)).add(0.72).max(0).pow2().mul(1.15).add(0.26))
    const tall = varying(flute.mul(0.105).add(fine.mul(0.05)).add(sin(x.mul(1.9)).mul(0.05)).add(0.34)).mul(mist.mul(0.35).add(1))
    // Four in ten rays grow into the mist, the others make room for them.
    const grows = step(dice.x, 0.4)
    const wide = mist.mul(grows).mul(5.2).add(1)
    const share = mix(float(1), grows.mul(2.6).div(wide), smoothstep(0, 0.35, mist))
    const [ex, ey, ez] = [0, 20, 40].map(apart => noise(vec3(x.mul(1.7), dice.y.mul(1.4).add(apart), ink.clock.mul(0.5))))
    const eddy = vec3(ex, ey, ez).mul(mist).mul(0.3)
    const patches = varying(noise(vec3(x.mul(2.3), dice.z.mul(0.7), ink.offset.add(6))).mul(0.62).add(0.5))
    const air = smoothstep(mist.mul(1.35).sub(0.62), mist.mul(1.35).sub(0.02), patches)
    const u = p.x.mul(0.5).add(0.5)
    const height = u.mul(tall)
    // Teal right above the hem, then blue, and violet where it ends.
    const sky = mix(mix(vec3(0.015, 1.45, 0.62), vec3(0.02, 0.62, 1.73), smoothstep(0.05, 0.4, u.mul(1.1))), vec3(0.99, 0.046, 2.25), smoothstep(0.32, 0.8, u.mul(1.1)))
    const surge = varying(unit(noise(vec3(x.mul(1.4).sub(ink.clock.mul(2.6)), 9, 1)).mul(1.9)).mul(0.75).add(0.6))
    const glow = vec3(0.1, 1.8, 0.98).mul(bell(height.sub(0.01), mist.mul(0.05).add(0.007)).mul(1.3).add(bell(height.sub(0.014), mist.mul(0.05).add(0.034)).mul(0.5))).mul(mist.mul(-0.55).add(1))
    const ray = sky.mul(smoothstep(0, mist.mul(0.2).add(0.05), u)).mul(smoothstep(1, mist.mul(-0.2).add(0.34), u)).mul(mix(bright, float(0.9), mist))
    return {
      shift: foot.mul(mist.mul(-0.3).add(1)).add(up.mul(hem.add(tall.mul(0.5)))).add(eddy).add(drawn(p, center, up, tall.mul(0.5), wide.mul(0.0125))),
      color: glow.add(ray).mul(bell(p.y, 0.5)).mul(surge).mul(share).mul(air).mul(0.42),
    }
  })
}
/** how many streamers each of the two ribbons has */
const wires = 7
/** Ikeya–Seki, the great comet of 1965, whose tail was twisted like a corkscrew. Two ribbons of streamers, one of ice and one of violet, wind around a white-hot thread, bright where they pass in front and dim behind it. Further back the screw opens up and its ribbons come apart into their wires. */
function ikeya(ink: Ink) {
  ink.strip(0.34, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry).toVar()
    const thread = pen(y.fwidth(), 0.0024)
    const open = arrow(age, 0.3).mul(0.118).add(0.006).add(smoothstep(0.3, 0.9, heat).mul(0.05)).toVar()
    const loose = smoothstep(0.25, 0.9, heat)
    const fanned = arrow(age, 0.55).mul(0.75).add(0.62).add(loose.mul(1.2)).toVar()
    const screw = x.mul(6.4).add(sin(x.mul(1.7)).mul(0.6)).sub(ink.clock.mul(6.5)).toVar()
    let light: Light = vec3(0)
    for (const [ribbon, [front, back]] of ([[[0.35, 1.7, 3], [0.03, 0.4, 1.9]], [[1.7, 0.42, 2.9], [0.6, 0.04, 1.6]]] as const).entries()) {
      for (let wire = 0; wire < wires; wire++) {
        const own = (salt: number) => roll(ribbon * wires + wire, salt)
        const place = wire / (wires - 1) - 0.5
        const angle = screw.add(ribbon * Math.PI).add(fanned.mul(place)).toVar()
        const near = cos(angle).mul(0.5).add(0.5)
        const drift = sin(x.mul(2 + own(99) * 2.6).add(own(100) * 40)).mul(loose).mul(0.045)
        const d = y.sub(sin(angle).mul(open)).sub(drift)
        // The two outer wires hold the ribbon together.
        light = light.add(mix(vec3(...back), vec3(...front), near).mul(thread(d)).mul(near.pow(1.5).mul(1.25).add(0.28)).mul(Math.abs(place) === 0.5 ? 1.5 : 0.85).mul(gone(heat, 0.54 + own(101) * 0.36, 0.12)))
      }
    }
    const pulse = unit(sin(x.mul(5.2).sub(ink.clock.mul(12)))).pow(3).mul(1.6).add(0.75)
    const core = vec3(2, 2.6, 3.1).mul(line(y, 0.003).mul(pulse)).add(vec3(0.2, 0.55, 2.4).mul(bell(y, open.mul(0.5).add(0.006)).mul(0.2)))
    return light.mul(arrow(age, 0.12).mul(0.55).add(0.45)).mul(1.8).add(core.mul(gone(heat, 0.72, 0.3))).add(coma(age, y, [1.2, 2.5, 2.1]))
  })
  ice(ink, {
    colors: [[0.8, 2, 2.7], [1.7, 0.8, 2.9]],
    density: 30,
    reach: 0.18,
  })
}
/** how many streamers the sheet is woven from */
const streamers = 24
/** Morehouse, the comet of 1908 that astronomers saw change its tail from one night to the next. All its streamers belong to one thin sheet that billows like a flag, so they crowd into bright folds where it turns its edge to the eye and spread out in between. Ice-blue on one side, magenta on the other. */
function morehouse(ink: Ink) {
  ink.strip(0.4, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry).toVar()
    const thread = pen(y.fwidth(), 0.0021)
    const open = arrow(age, 0.36).add(ink.dry.mul(0.12)).toVar()
    const loose = smoothstep(0.3, 0.95, heat).toVar()
    const big = x.mul(2.7).sub(ink.clock.mul(4.2)).add(sin(x.mul(1.1)).mul(0.8)).toVar()
    const small = x.mul(5.9).sub(ink.clock.mul(6.6)).toVar()
    let light: Light = vec3(0)
    for (let index = 0; index < streamers; index++) {
      const own = (salt: number) => roll(index, salt)
      const share = index / (streamers - 1)
      const place = share * 2 - 1
      const fold = sin(big.add(place * 1.9)).mul(0.078).add(sin(small.sub(place * 1.5)).mul(0.026))
      const drift = sin(x.mul(2 + own(102) * 2.4).add(own(103) * 40)).mul(loose).mul(0.05)
      const d = y.sub(fold.add(place * 0.082).mul(open)).sub(drift)
      // Which side of the sheet one sees.
      const front = cos(big.add(place * 1.9)).mul(0.5).add(0.5)
      const tint = mix(vec3(0.02 + share * 0.2, 0.95 - share * 0.55, 2.9), vec3(2.3, 0.02, 1.5), front.oneMinus().pow(1.6))
      const bright = Math.abs(place) === 1 ? 1.9 : 0.8
      light = light.add(tint.mul(thread(d)).mul(front.mul(0.5).add(0.62)).mul(bright).mul(gone(heat, 0.52 + own(104) * 0.4, 0.12)))
    }
    return light.mul(arrow(age, 0.2).mul(0.66).add(0.34)).mul(1.65).add(coma(age, y, [1.2, 2.5, 2.1]))
  })
  ice(ink, {
    colors: [[0.8, 2, 2.7], [1.9, 0.6, 2.6]],
    density: 26,
    reach: 0.2,
  })
}
/** A laser tunnel turning like a drill. A sheet of light closes into a tube around the way, whose walls cut smoke open in front and behind. The smoke is drawn out into long streaks that spiral around the tube, so those in front cross those behind, and the rainbow winds along with them. Where the walls turn away from the eye, they are brightest. In the end the tube widens and thins, and its streaks drift apart. */
function vortex(ink: Ink) {
  ink.strip(0.32, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry).toVar()
    const loose = smoothstep(0.3, 0.9, heat).toVar()
    const radius = smoothstep(0, 0.45, age).mul(0.155).add(0.014).add(loose.mul(0.07)).toVar()
    const middle = y.sub(sin(x.mul(0.9)).mul(0.02)).toVar()
    const across = middle.div(radius).clamp(-1, 1).toVar()
    const deep = across.mul(across).oneMinus().max(0).sqrt().toVar()
    const spin = x.mul(3.7).sub(ink.clock.mul(3.4)).toVar()
    let smoke: Scalar = float(0)
    // The wall in front and what shows of the one behind it.
    for (const [side, bright] of [[1, 1], [-1, 0.34]] as const) {
      const depth = deep.mul(side)
      const still = vec3(x.mul(0.62), across.mul(cos(spin)).add(depth.mul(sin(spin))).mul(1.1).add(3), depth.mul(cos(spin)).sub(across.mul(sin(spin))).mul(1.1))
      const bent = still.add(orbNoise(still.mul(0.9)).xyz.mul(0.7))
      const pool = orbNoise(bent)
      const swirls = orbNoise(bent.mul(2.1).add(pool.xyz.mul(0.5)).add(3.3))
      // Sharp where the light enters a wisp, soft on its way out of it.
      const wet = pool.x.sub(loose.mul(0.7)).add(0.06).toVar()
      const wisp = smoothstep(0, 0.05, wet).mul(exp(wet.max(0).mul(-4.2)))
      const veins = ridge(swirls.x, 16).mul(0.95).add(ridge(pool.y, 20).mul(0.8)).mul(loose.mul(-0.5).add(1))
      smoke = smoke.add(wisp.pow(1.4).mul(0.8).add(veins.mul(1.35)).add(0.03).mul(bright))
    }
    // A third of the rainbow at a time.
    const tint = (place: Scalar): Light => cos(vec3(0, 2.1, 4.2).add(x.mul(1.15).sub(ink.clock.mul(0.9)).add(place.mul(0.55)).mul(turn * 0.32))).mul(0.5).add(0.5).pow(3).mul(2.5).add(0.01)
    // There is more of a wall where one looks along it.
    const skin = deep.add(0.16).reciprocal().mul(0.56)
    const hem = pen(y.fwidth(), 0.0028)(middle.abs().sub(radius))
    const inside = smoothstep(1.012, 0.985, middle.div(radius).abs())
    const share = smoothstep(0.014, 0.09, radius).mul(0.72).add(0.28)
    return tint(across).mul(smoke).mul(skin).add(tint(middle.sign()).add(0.09).mul(hem).mul(1.5)).mul(inside).mul(share).mul(gone(heat, 0.88, 0.3))
  })
}
/** how many chords are on their way out to either side at any place */
const chords = 4
/** how bright each string of a chord is, the one that set out first the brightest */
const chord = [0.8, 0.95, 1.6]
/** Pons, after the man who found more comets than anyone else. Its tail is strung like a harp: dead straight strings leave the glowing middle in chords of three with dark air between them, all at the same slight angle, and end at the edge, so it is made of arrowheads within arrowheads that all point ahead. White-gold as they set out, they cool down to a deep blue on their way. In the end one after another lets go and drifts away. */
function pons(ink: Ink) {
  ink.strip(0.3, ({meters, age, y}) => {
    const x = meters.add(ink.offset)
    const heat = age.mul(0.4).add(ink.dry).toVar()
    const spread = arrow(age, 0.26).toVar()
    const open = spread.mul(0.142).add(0.002).toVar()
    const thread = pen(y.fwidth(), 0.0024)
    const middle = y.sub(sin(x.mul(1.3).add(1)).mul(0.01).mul(spread)).toVar()
    const loose = smoothstep(0.26, 0.9, heat).toVar()
    const pulse = unit(sin(x.mul(3.9).add(middle.abs().mul(20)).sub(ink.clock.mul(5)))).pow(2).mul(1.3).add(0.6)
    const strung = chords * chord.length
    let light: Light = vec3(0)
    for (const side of [-1, 1]) {
      for (let index = 0; index < strung; index++) {
        const at = (Math.floor(index / chord.length) + index % chord.length * 0.17) / chords
        // How far it has come on its way out, which takes it 90 cm, and which string this is.
        const turned = x.div(-0.9).add(at + (side > 0 ? 0.5 / strung : 0) + 50).toVar()
        const way = fract(turned).toVar()
        const seed = hash(floor(turned).mul(31).add(index * 7 + (side + 1) * 400 + 60)).toVar()
        const drift = sin(x.mul(seed.mul(2).add(2)).add(seed.mul(60))).mul(loose).mul(0.05)
        const tint = mix(mix(vec3(3.3, 1.7, 0.35), vec3(0.5, 0.95, 2.5), smoothstep(0.05, 0.5, way)), vec3(0.03, 0.16, 2.8), smoothstep(0.4, 1, way))
        light = light.add(tint.mul(thread(middle.mul(side).sub(open.mul(way)).sub(drift))).mul(smoothstep(0, 0.05, way)).mul(smoothstep(1, 0.93, way)).mul(gone(heat, seed.mul(0.38).add(0.5), 0.11)).mul(chord[index % chord.length]))
      }
    }
    const core = vec3(3.3, 2.5, 1.3).mul(thread(middle).mul(1.5).add(bell(middle, 0.012).mul(0.2))).mul(gone(heat, 0.74, 0.26))
    return light.mul(pulse).mul(spread.mul(0.6).add(0.4)).mul(1.7).add(core).add(coma(age, y, [2.6, 2.3, 1.5]))
  })
  ice(ink, {
    colors: [[2.6, 2, 0.9], [0.4, 1, 2.9]],
    density: 24,
    reach: 0.16,
  })
}
/** how many threads of glass lie side by side, and how long the needles are they snap into, in meters */
const [lanes, needle] = [21, 0.095]
/** The Geminids, the meteors of December, which are crumbs of a rock that breaks apart a little more each time it passes the sun. Threads of cut glass, thin as a hair, open like an arrowhead, whose one edge splits the light into gold and the other into violet. Further back they snap, needle by needle, and every one turns away from where it was and tumbles through the air as glitter, flashing in a color of the rainbow whenever it catches the light. */
function geminid(ink: Ink) {
  /** a needle’s own fixed numbers from 0 to 1, the same for the thread as long as it holds and for the needle on its own */
  const own = (seed: Scalar, salt: number) => hash(seed.add(ink.offset.mul(1000)).add(salt * 4001))
  /** how dissolved the arrow is where a needle snaps off, the outer ones a little sooner */
  const snaps = (seed: Scalar, edge: Scalar) => own(seed, 0).mul(0.3).add(0.21).sub(edge.mul(0.07))
  /** how far each thread’s needles are shifted against the others’, so no two break at the same place */
  const shifts = Array.from({length: lanes}, (_, lane) => roll(lane, 120))
  ink.strip(0.26, ({meters, age, y}) => {
    const heat = age.mul(0.4).add(ink.dry).toVar()
    const spread = arrow(age, 0.3).toVar()
    const thread = pen(y.fwidth(), 0.0018)
    const x = meters.add(ink.offset)
    let light: Light = vec3(0)
    for (const [lane, shift] of shifts.entries()) {
      const place = lane / (lanes - 1) * 2 - 1
      const edge = Math.abs(place)
      const seed = floor(meters.div(needle).sub(shift)).mul(lanes).add(lane)
      const glint = unit(sin(x.mul(3.1 + shift * 2).sub(ink.clock.mul(5)).add(shift * 40))).pow(3).mul(2.2).add(0.55)
      const tint = place < 0 ? vec3(2.3 + edge * 0.6, 2.5 - edge * 1.4, 2.8 - edge * 2.2) : vec3(2.3 - edge * 1.4, 2.5 - edge * 2, 2.8 + edge * 0.2)
      light = light.add(tint.mul(thread(y.sub(spread.mul(place * 0.128)))).mul(glint).mul(edge === 1 ? 1.5 : 1).mul(step(heat, snaps(seed, float(edge)))))
    }
    return light.mul(0.96).add(coma(age, y, [2.1, 2.5, 2.8]))
  })
  const count = counter()
  ink.stamps(lanes / needle, mark => {
    const index = count(mark.meters)
    const lane = index % lanes
    const piece = Math.floor(index / lanes)
    const root = (piece + 0.5 + shifts[lane]) * needle
    mark.point.addScaledVector(mark.direction, root - mark.meters)
    mark.meters = root
    mark.dice = [piece * lanes + lane, lane / (lanes - 1), 0, 0]
  }, ({p, dice, age, center, axis}) => {
    const heat = age.mul(0.4).add(ink.dry)
    const side = aside({
      axis,
      center,
    })
    const deep = side.cross(axis)
    const seed = dice.x.add(0.5).floor()
    const place = dice.y.mul(2).sub(1)
    const [a, b, c] = [1, 2, 3].map(salt => own(seed, salt))
    const since = heat.sub(snaps(seed, place.abs())).max(0)
    // Off with a snap, then slower and slower.
    const {far} = thrown(since, 3.4)
    const spin = a.sub(0.5).mul(far).mul(20)
    const tilt = b.sub(0.5).mul(far).mul(17)
    const heading = axis.mul(cos(spin)).add(side.mul(sin(spin))).add(deep.mul(sin(tilt))).normalize()
    const drift = side.mul(place.mul(0.42).add(a.sub(0.5).mul(0.6))).add(deep.mul(b.sub(0.5).mul(1.1))).add(axis.mul(c.sub(0.5).mul(0.5))).mul(far)
    const flash = unit(sin(spin.mul(1.7).add(tilt).add(ink.clock.mul(c.mul(7).add(9))).add(c.mul(60)))).pow(5)
    // Another color the further it has turned.
    const fire = spectral(fract(c.mul(7.3).add(far.mul(2.2))).mul(0.8).add(0.1)).mul(3.6).add(0.25)
    const glow = bell(p.y, p.x.abs().oneMinus().max(0).pow(0.6).mul(0.42).add(0.01))
    return {
      shift: side.mul(place.mul(arrow(age, 0.3)).mul(0.128)).add(drift).add(drawn(p, center, heading, c.mul(0.35).add(0.65).mul(needle * 0.5), 0.0066)),
      color: mix(vec3(1, 1.2, 1.7), fire, flash.mul(1.6).saturate()).mul(glow).mul(flash.mul(2.6).add(0.75)).mul(step(1e-5, since)).mul(gone(heat, b.mul(0.24).add(0.7), 0.18)),
    }
  })
}

export const designs: Record<TrailDesign, (ink: Ink) => void> = {
  filandre,
  flint,
  'great-rift': greatRift,
  daybreak,
  'ring-of-fire': ringOfFire,
  nishiki,
  cestum,
  ikat,
  vela,
  ikeya,
  morehouse,
  vortex,
  pons,
  geminid,
}
