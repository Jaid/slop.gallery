import type {ColorRepresentation} from 'three/webgpu'

import {Color} from 'three/webgpu'

/** What a {@link WoodColor} is mixed from, each color in any form three takes, like an sRGB hex number. */
export type WoodPalette = {
  /** the darker of the soft bands that run along the fibers */
  dark: ColorRepresentation
  /** the lighter of them, the early wood of a growth ring */
  light: ColorRepresentation
  /** the thin, dark late wood between the growth rings, whose shades the knots and the joints between pieces are */
  ring: ColorRepresentation
  /** how much the pieces cut from the wood differ in tone, 0.1 by default */
  variation?: number
}

/** how bright the joints between pieces are against the rings, in their shadow and full of dust */
const seamShade = 0.25

/**
 * The color of a wood, resolved to every value its shader paints with, which it reads from here as uniforms.
 *
 * It stays as it was mixed, as many woods may share it; {@link with} and {@link stained} mix another from it.
 */
export default class WoodColor {
  readonly dark: Color
  readonly light: Color
  readonly ring: Color
  /** the joints between boards and blocks */
  readonly seam: Color
  readonly variation: number

  constructor({dark, light, ring, variation = 0.1}: WoodPalette) {
    this.dark = new Color(dark)
    this.light = new Color(light)
    this.ring = new Color(ring)
    this.seam = this.ring.clone().multiplyScalar(seamShade)
    this.variation = variation
  }

  /** The same wood under a stain, which multiplies its colors, so it tints and darkens but never bleaches them. */
  stained(stain: ColorRepresentation) {
    const tint = new Color(stain)
    const under = (color: Color) => color.clone().multiply(tint)
    return this.with({
      dark: under(this.dark),
      light: under(this.light),
      ring: under(this.ring),
    })
  }

  /** The same wood with some of its colors changed. */
  with(changes: Partial<WoodPalette>) {
    const {dark, light, ring, variation} = this
    return new WoodColor({
      dark,
      light,
      ring,
      variation,
      ...changes,
    })
  }
}
