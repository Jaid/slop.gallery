import type {Hues} from '#src/lib/hues.ts'
import type {GazeFeel} from './feel.ts'

import hsl from 'okhsl'

import {irisHome, irisPalette} from './feel.ts'

/** The hue in degrees from 0 up to 360. */
const wrapped = (hue: number) => (hue % 360 + 360) % 360

/** The light of the curator’s gaze on a work of the given hues, as the feel’s `light` has it, see `feel.light`: in the hue the work lacks, or its own on a work without color to speak of; its hue in degrees and its color, packed sRGB. */
export function lightOf({hue, lightness, saturation}: GazeFeel['light'], hues?: Hues) {
  const chosen = wrapped(hues?.lacking ?? hue)
  return {
    hue: chosen,
    color: hsl.integer(chosen, saturation, lightness),
  }
}

/** The iris’ colors, packed sRGB, each turned `follow` of the way from its own green toward the light’s `hue`, the shorter way round. */
export function irisColorsOf(hue: number, follow: number) {
  const turn = follow * (wrapped(hue - irisHome + 180) - 180)
  const turned = ([own, saturation, lightness]: readonly [number, number, number]) => hsl.integer(wrapped(own + turn), saturation, lightness)
  return {
    inner: turned(irisPalette.inner),
    outer: turned(irisPalette.outer),
    limbus: turned(irisPalette.limbus),
  }
}
