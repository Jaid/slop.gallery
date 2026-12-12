import type {Amount} from '../lib/canvasSurface.ts'
import type {BlinkingLights} from './blinkingLights.ts'
import type {Node, NodeMaterial} from 'three/webgpu'

import {mix, output, sin, time, vec2, vec3, vec4} from 'three/tsl'

import {amountNode} from '../lib/canvasSurface.ts'
import {maxReach} from './lightMap.ts'

/** how the lights blink: the blinking material’s fields */
export type BlinkingKnobs = {
  /** how white a lit bulb burns at its heart, as if overexposed: 1 burns just the heart itself fully white, more widens the white core, 0 keeps the whole bulb the color of its light; a weaker light burns as much less */
  burn: Amount
  /** how far from a lit bulb’s heart toward its edge the white reaches, as a share of the way */
  burnReach: Amount
  /** how far beyond its edge the glow of a lit bulb reaches, in radii of the bulb, up to {@link maxReach} */
  glowRange: Amount
  /** how bright the glow of a lit bulb is right at its edge, as a share of the bulb’s light */
  glowStrength: Amount
  /** the seconds from string A lighting up to its next lighting up */
  period: Amount
  /** how brightly a lit bulb shines, in multiples of the light the light map drew for it */
  shine: Amount
  /** how gently one string hands over to the other, 0 for a hard switch, 1 for a sine */
  softness: Amount
}
type Float = Node<'float'>
type Color = Node<'vec3'>

/** The glow at `distance` radii from a bulb’s edge: 1 at the edge, falling off like light does and ending at `range` without a visible rim, since even a faint added light shows on a dark night. */
const falloff = (distance: Float, range: Float) => {
  const left = distance.div(range).oneMinus().max(0)
  return left.mul(left).mul(left)
}

/**
 * Switches the bulbs of `lights` on and off over whatever `material` shows, its output or else the image it shows: an unlit bulb stays as shown, which the image model painted switched off, a lit one shines in the color and brightness the light map drew it in, as if seen through its own glass, `light × (shown + shine)`, burns white toward its heart as if overexposed (`burn`, `burnReach`) and casts a glow in that color round it. Both are light the work emits, so whatever light the material answers doesn’t dim them.
 * The two strings take turns along the clock, A lighting up as B goes out, every `period` seconds.
 */
export default function paintBlinking(material: NodeMaterial, {lightsA, lightsB, masks}: Pick<BlinkingLights, 'lightsA' | 'lightsB' | 'masks'>, knobs: BlinkingKnobs) {
  const burn = amountNode(knobs.burn)
  const burnReach = amountNode(knobs.burnReach)
  const glowRange = amountNode(knobs.glowRange)
  const glowStrength = amountNode(knobs.glowStrength)
  const period = amountNode(knobs.period)
  const shine = amountNode(knobs.shine)
  const softness = amountNode(knobs.softness)
  const shown = (material.outputNode ?? output) as Node<'vec4'>
  const painted = shown.rgb
  const strings = masks.rg
  // How white a lit bulb burns here before its light is weighed in: nothing until `burnReach` of the way from the heart to the edge, rising smoothly to `burn` at the heart.
  const heat = masks.b.smoothstep(burnReach.clamp(0.001, 1).oneMinus(), 1).mul(burn)
  const distance = vec2(lightsA.a, lightsB.a).mul(maxReach)
  const soft = softness.max(0.001)
  const litA = sin(time.mul(Math.PI * 2).div(period)).smoothstep(soft.negate(), soft)
  const litB = litA.oneMinus()
  const shining = (light: Color) => {
    const seen = light.mul(painted.add(shine))
    // A weaker light burns as much less white; burnt toward the screen’s white without dimming a channel brighter already, so a red bulb’s heart turns white while its rim stays red.
    const whiteness = heat.mul(light.r.max(light.g).max(light.b)).min(1)
    return seen.max(mix(seen, vec3(1), whiteness))
  }
  // Inside a bulb, the light of its own string, which the lights textures hold at full strength where they are nearest.
  const bulbs = mix(mix(painted, shining(lightsA.rgb), strings.x.mul(litA)), shining(lightsB.rgb), strings.y.mul(litB))
  // Around them, a glow that adds to what is shown there, never over a bulb.
  const glow = lightsA.rgb.mul(falloff(distance.x, glowRange).mul(litA)).add(lightsB.rgb.mul(falloff(distance.y, glowRange).mul(litB)))
  const around = strings.x.add(strings.y).min(1).oneMinus()
  material.outputNode = vec4(bulbs.add(glow.mul(around).mul(glowStrength)), shown.a)
}
