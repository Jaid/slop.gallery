import type {ScreenState} from '../base/MoodScreen.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {array, float, If, Loop, min, mix, mx_noise_float, screenSize, screenUV, smoothstep, vec2, vec3, vec4} from 'three/tsl'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'

import MoodScreen from '../base/MoodScreen.ts'

/** a color as display-space RGB, since the frame beneath the boughs has already been tone mapped */
const display = (color: number) => vec3((color >> 16) / 255, (color >> 8 & 255) / 255, (color & 255) / 255)
/** how far into the view the boughs reach from each corner at most, along both edges together, in short sides of the screen, which keeps the middle clear on every screen from 4:3 to 21:9 */
export const garlandReach = 0.56
/** how many boughs reach in from each corner, how soft their out-of-focus outline is, and how many bulbs hang on each */
const boughCount = 5
const blur = 0.014
const bulbsPerBough = 2
/** the bulbs’ colors in turn, mostly warm white */
const bulbColors = [christmasColors.warm, christmasColors.red, christmasColors.warm, christmasColors.green, christmasColors.amber, christmasColors.warm, christmasColors.blue, christmasColors.warm, christmasColors.red, christmasColors.warm]
/** deterministic pseudo-random fractions */
const hash = (index: number, seed: number) => {
  const value = Math.sin(index * 127.1 + seed * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
/**
 * Every bough of every corner, in short sides of the screen from the corner: where it enters the view, on one of the corner’s two edges, which way it reaches in, how long it is and how thick at its base, tapering toward its tip. Every corner grows its own.
 */
export const boughs = Array.from({length: 4 * boughCount}, (_, index) => {
  const place = index % boughCount
  // entering along the side edge or the top or bottom edge in turn, spread from the corner outward
  const onSide = place % 2 === 0
  const along = 0.02 + place / boughCount * 0.24 + hash(index, 1) * 0.05
  const start = onSide ? [0, along] as const : [along, 0] as const
  // reaching in toward the middle of the corner, fanned out a little
  const toward = Math.PI / 4 + (onSide ? -1 : 1) * (0.25 + hash(index, 2) * 0.35)
  const length = 0.16 + hash(index, 3) * 0.1 - place * 0.02
  return {
    start,
    direction: [Math.cos(toward), Math.sin(toward)] as const,
    length,
    width: 0.04 + hash(index, 4) * 0.02,
  }
})
/** Every bulb of every corner: hung along its boughs, larger the nearer the eye, and when each twinkles. */
export const bulbs = boughs.flatMap((bough, index) => Array.from({length: bulbsPerBough}, (_, which) => {
  const seed = index * bulbsPerBough + which
  const t = 0.2 + (which + hash(seed, 6)) / bulbsPerBough * 0.55
  const aside = (hash(seed, 7) - 0.5) * bough.width * 0.7
  const near = hash(seed, 8)
  return {
    position: [bough.start[0] + bough.direction[0] * bough.length * t - bough.direction[1] * aside, bough.start[1] + bough.direction[1] * bough.length * t + bough.direction[0] * aside] as const,
    radius: 0.012 + near * near * 0.034,
    rate: 0.8 + hash(seed, 9) * 1.4,
    phase: hash(seed, 10) * Math.PI * 2,
    color: bulbColors[seed % bulbColors.length],
  }
}))
const boughLines = array(boughs.map(bough => vec4(...bough.start, ...bough.direction)))
const boughSizes = array(boughs.map(bough => vec2(bough.length, bough.width)))
const bulbShapes = array(bulbs.map(bulb => vec4(...bulb.position, bulb.radius, bulb.rate)))
const bulbHues = array(bulbs.map(bulb => vec4(display(bulb.color), bulb.phase)))
/** the dark, out-of-focus fir of the boughs, in display space */
const firShade = display(hsl.integer(150, 55, 17))
/** the fir where the lights catch it, in display space */
const firLit = display(hsl.integer(130, 60, 52))

/**
 * The Christmas Orb’s garland: boughs of fir reaching in from every corner of the view, out of focus as if right in front of the eye, each a stem feathered with soft needles slanting toward its tip, strung with fairy lights blurred into soft discs that light up one after another as the mood comes in, twinkle while it holds and dim away as it leaves, their glow catching the needles round them. Every corner grows its boughs its own way. The middle of the view stays clear.
 */
export default class GarlandLights extends MoodScreen {
  draw(frame: Node<'vec3'>, {arrival, presence, time}: ScreenState): Node<'vec3'> {
    const short = min(screenSize.x, screenSize.y)
    // From the nearest corner, in short sides of the screen, so the boughs keep their shape on every screen.
    const p = min(screenUV, screenUV.oneMinus()).mul(screenSize).div(short).toVar()
    const result = frame.toVar()
    If(p.x.add(p.y).lessThan(garlandReach), () => {
      const corner = screenUV.x.step(0.5).add(screenUV.y.step(0.5).mul(2)).toInt().toVar()
      // The boughs: each a stem tapering to its tip, feathered with needles that slant toward it, the tufts of its outline soft as if out of focus.
      const bare = float(1).toVar()
      const needles = float(0).toVar()
      Loop(boughCount, ({i}) => {
        const index = corner.mul(boughCount).add(i)
        const line = boughLines.element(index)
        const size = boughSizes.element(index)
        const offset = p.sub(line.xy)
        const along = offset.dot(line.zw)
        const t = along.div(size.x).clamp()
        const aside = offset.dot(vec2(line.w.negate(), line.z))
        const half = size.y.mul(float(1).sub(t.mul(0.75))).mul(smoothstep(-0.02, 0.03, along))
        // the outline jagged with tufts of needles pointing toward the tip, each tuft a little longer or shorter
        const tuft = along.mul(80).sub(aside.abs().mul(60)).add(aside.sign().mul(0.5)).fract()
        const tufts = tuft.mul(half.mul(0.45)).sub(half.mul(0.2)).add(mx_noise_float(vec2(along.mul(30), aside.sign().add(float(index).mul(3.7)))).mul(half.mul(0.2)))
        const inside = half.add(tufts).sub(aside.abs())
        const cover = smoothstep(-blur, blur, inside).mul(smoothstep(size.x.add(0.02), size.x.sub(0.01), along))
        // needles slanting from the stem toward the tip, blurred into soft streaks
        const streaks = along.sub(aside.abs().mul(0.9)).mul(110).add(float(index).mul(1.3)).sin().mul(0.5).add(0.5).pow(1.5)
        const stem = smoothstep(0.012, 0, aside.abs())
        needles.assign(mix(needles, streaks.mul(0.45).add(0.4).sub(stem.mul(0.25)), cover))
        bare.mulAssign(cover.oneMinus())
      })
      const coverage = bare.oneMinus().mul(presence).mul(arrival.smoothstep(0, 0.35))
      // The bulbs: soft discs, a little brighter at their rims, lighting up one after another as the mood arrives, their light spilling onto the needles round them.
      const glow = vec3(0).toVar()
      const spill = vec3(0).toVar()
      Loop(boughCount * bulbsPerBough, ({i}) => {
        const index = corner.mul(boughCount * bulbsPerBough).add(i)
        const shape = bulbShapes.element(index)
        const hue = bulbHues.element(index)
        const distance = p.sub(shape.xy).length().div(shape.z)
        const disc = smoothstep(1, 0.72, distance).mul(smoothstep(0.3, 0.95, distance).mul(0.25).add(0.75))
        const halo = distance.mul(-1.1).exp().mul(0.4)
        const lit = arrival.mul(boughCount * bulbsPerBough + 2).sub(float(i).add(1)).clamp()
        const twinkle = time.mul(shape.w).add(hue.w).sin().mul(0.2).add(0.8)
        const shine = hue.xyz.mul(lit).mul(twinkle)
        glow.addAssign(shine.mul(disc.mul(1.1).add(halo)))
        spill.addAssign(shine.mul(distance.mul(-0.7).exp()))
      })
      const fir = mix(firShade, firLit, spill.length().mul(0.7).mul(needles.mul(0.8).add(0.2)).clamp()).mul(needles.mul(0.6).add(0.6))
      const boughsShown = mix(frame, fir, coverage.mul(0.96))
      // The faintest edges of the halos fade out before the reach, so nothing ends in a seam.
      const shown = glow.mul(presence).mul(smoothstep(garlandReach, garlandReach - 0.06, p.x.add(p.y)))
      // Screen blending, so the lights brighten what lies beneath without blowing past white.
      result.assign(vec3(1).sub(vec3(1).sub(boughsShown).mul(vec3(1).sub(shown.min(1)))))
    })
    return result
  }
}
