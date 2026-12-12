import type {BoardLayout, WoodFinish} from './WoodFinish.ts'

import {Color, Vector4} from 'three/webgpu'

import {seedTurn} from './seeds.ts'

/** the axes the fibers can run along, see `WoodMaterialOptions.grain` */
export type WoodAxis = 'level' | 'x' | 'y' | 'z'

const axes: Record<WoodAxis, readonly [number, number, number, number]> = {
  x: [1, 0, 0, 0],
  y: [0, 1, 0, 0],
  z: [0, 0, 1, 0],
  level: [0, 0, 0, 1],
}
/** The average of a growth ring’s wave raised to the power `exponent`, which the rings fade to before they could shimmer. */
export function ringAverage(exponent: number) {
  const steps = 512
  let sum = 0
  for (let step = 0; step < steps; step++) {
    sum += (Math.sin((step + 0.5) / steps * Math.PI * 2) * 0.5 + 0.5) ** exponent
  }
  return sum / steps
}

/**
 * The uniforms a wood graph reads, which any material can hold as `wood`, like a mirroring floor that is no {@link WoodMaterial}.
 *
 * Every value lives in an object, as three tells materials apart by whether their numbers are 0, which would split looks into builds of their own.
 */
export default class WoodUniforms {
  /** the fibers’ axis, one of x, y and z, or w for whichever horizontal axis lies in the face */
  readonly axis = new Vector4(1, 0, 0, 0)
  /** board width, shortest and longest board and bevel, in meters */
  readonly boards = new Vector4(0.15, 1, 2, 0.003)
  readonly dark = new Color
  /** rays, knots, burl and grime */
  readonly features = new Vector4
  /** figure, variation, pores and relief */
  readonly figure = new Vector4
  /** the light it gets from its surroundings beyond the scene’s lights, scattered back in its own color, as a linear factor */
  readonly glow = new Color(0, 0, 0)
  /** the seam’s half width, the seed’s offset and whether the boards run along z, 0 or 1 */
  readonly joints = new Vector4(0.002, 1_000_003, 0, 0)
  /** the boards as they were last laid by {@link setBoards}, if ever */
  layout?: BoardLayout
  readonly light = new Color
  readonly ring = new Color
  /** the rings’ frequency, the exponent thinning their late wood, their average and how far they meander */
  readonly rings = new Vector4
  readonly seamColor = new Color
  /** x: how far the finish’s seed turns every piece’s own value, from 0 to 1, which picks another figure from the same timber */
  readonly seed = new Vector4(0, 0, 0, 0)
  readonly stain = new Color
  /** roughness, gloss, the gloss’ roughness and the grain’s scale */
  readonly surface = new Vector4(0.5, 0, 0.1, 1)

  setAxis(axis: WoodAxis) {
    this.axis.set(...axes[axis])
  }

  setBoards(layout: BoardLayout) {
    const {axis, bevel, length: [shortest, longest], seam, seamColor, seed, width} = layout
    if (!(width > 0) || !(shortest > 0) || !(longest >= shortest)) {
      throw new RangeError('Boards need a positive width and a shortest length no longer than the longest.')
    }
    this.layout = layout
    this.boards.set(width, shortest, longest, bevel)
    // Hashes need non-negative seeds; the offset keeps every course index positive for ±10 km.
    this.joints.set(seam, 1_000_003 + seed * 7919, axis === 'z' ? 1 : 0, 0)
    this.seamColor.setHex(seamColor)
  }

  setFinish({gloss = 0, glossRoughness = 0.1, grime = 0, relief = 1, roughness, scale = 1, seed = 0, stain = 0xFF_FF_FF, timber}: WoodFinish) {
    if (!(scale > 0)) {
      throw new RangeError('The grain needs a positive scale.')
    }
    if (!Number.isInteger(seed)) {
      throw new RangeError('The figure’s seed needs to be a whole number.')
    }
    const exponent = 1 + (timber.ringFineness ?? 0.5) * 6
    this.dark.setHex(timber.dark)
    this.light.setHex(timber.light)
    this.ring.setHex(timber.ring)
    this.stain.setHex(stain)
    this.rings.set(timber.rings, exponent, ringAverage(exponent), timber.meander ?? 6)
    this.figure.set(timber.figure ?? 0.7, timber.variation ?? 0.1, timber.pores, relief)
    this.features.set(timber.rays ?? 0, timber.knots ?? 0, timber.burl ?? 0, grime)
    this.surface.set(roughness, gloss, glossRoughness, scale)
    this.seed.setX(seedTurn(seed))
  }
}
