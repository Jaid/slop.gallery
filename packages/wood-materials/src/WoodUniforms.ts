import type {Sawing} from './sawing.ts'
import type {BoardLayout, ParquetLayout, ParquetPattern, WoodFinish} from './WoodFinish.ts'

import {Color, Vector4} from 'three/webgpu'

import {sawings} from './sawing.ts'
import {layoutOffset, seedTurn} from './seeds.ts'

/** the axes the fibers can run along, see `WoodMaterialOptions.grain` */
export type WoodAxis = 'level' | 'x' | 'y' | 'z'

const axes: Record<WoodAxis, readonly [number, number, number, number]> = {
  x: [1, 0, 0, 0],
  y: [0, 1, 0, 0],
  z: [0, 0, 1, 0],
  level: [0, 0, 0, 1],
}
/** the patterns’ numbers in the `wood.pattern` uniform */
export const parquetPatterns: Record<ParquetPattern, number> = {
  blocks: 0,
  herringbone: 1,
  chevron: 2,
  basketweave: 3,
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
  /** how boards lie on floors, ceilings and slopes: x and z of the direction they run along, then of the direction they lie side by side across */
  readonly boardFrame = new Vector4(1, 0, 0, 1)
  /** board width, shortest and longest board and bevel, in meters */
  readonly boards = new Vector4(0.15, 1, 2, 0.003)
  readonly dark = new Color
  /** rays, knots, burl and grime */
  readonly features = new Vector4
  /** figure, variation, pores and relief */
  readonly figure = new Vector4
  /** the light it gets from its surroundings beyond the scene’s lights, scattered back in its own color, as a linear factor */
  readonly glow = new Color(0, 0, 0)
  /** the seam’s half width, the seed’s offset, whether the boards run unbroken and whether they stand upright on walls, 0 or 1 each */
  readonly joints = new Vector4(0.002, 1_000_003, 0, 0)
  /** the boards or the parquet as they were last laid by {@link setBoards} or {@link setParquet}, if ever */
  layout?: BoardLayout | ParquetLayout
  readonly light = new Color
  /** the parquet’s pattern, see {@link parquetPatterns}, whether its blocks stand on end, 0 or 1, and where it starts in world x and z */
  readonly pattern = new Vector4
  readonly ring = new Color
  /** the rings’ frequency, the exponent thinning their late wood, their average and how far they meander */
  readonly rings = new Vector4
  /** the lean of the sawn faces, its spread, the pith’s distance and the rings’ density, 0 for the timber’s plain figure, see `sawings` */
  readonly sawing = new Vector4
  readonly seamColor = new Color
  /** x: how far the finish’s seed turns every piece’s own value, from 0 to 1, which picks another figure from the same timber */
  readonly seed = new Vector4(0, 0, 0, 0)
  readonly stain = new Color
  /** roughness, gloss, the gloss’ roughness and the grain’s scale */
  readonly surface = new Vector4(0.5, 0, 0.1, 1)
  /** x: how far a wire brush wore the early wood away */
  readonly wear = new Vector4

  setAxis(axis: WoodAxis) {
    this.axis.set(...axes[axis])
  }

  setBoards(layout: BoardLayout) {
    const {angle = 0, axis, bevel, length: [shortest, longest], sawn = 'flat', seam, seamColor, seed, walls = 'level', width} = layout
    const unbroken = shortest === Infinity
    if (!(width > 0) || !(shortest > 0) || !(longest >= shortest) || longest === Infinity && !unbroken) {
      throw new RangeError('Boards need a positive width and a shortest length no longer than the longest, both Infinity for unbroken boards.')
    }
    const offset = layoutOffset(seed)
    this.layout = layout
    // The angle turns both directions round y, from x toward z.
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const turn = (x: number, z: number) => [x * cos - z * sin, x * sin + z * cos]
    this.boardFrame.set(...(axis === 'z' ? [...turn(0, 1), ...turn(1, 0)] : [...turn(1, 0), ...turn(0, 1)]) as [number, number, number, number])
    this.boards.set(width, unbroken ? 1 : shortest, unbroken ? 1 : longest, bevel)
    this.joints.set(seam, offset, unbroken ? 1 : 0, walls === 'upright' ? 1 : 0)
    this.seamColor.setHex(seamColor)
    this.setSawing(sawn)
  }

  setFinish({brushed = 0, gloss = 0, glossRoughness = 0.1, grime = 0, relief = 1, roughness, scale = 1, seed = 0, stain = 0xFF_FF_FF, timber}: WoodFinish) {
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
    this.wear.setX(brushed)
  }

  setParquet(layout: ParquetLayout) {
    const {angle = 0, bevel, endGrain = false, length, origin = [0, 0], pattern, sawn = 'flat', seam, seamColor, seed, width} = layout
    if (!(width > 0) || !(length >= width)) {
      throw new RangeError('Parquet needs blocks of a positive width and at least as long.')
    }
    // Herringbone and basketweave only close when a block is as long as a whole number of them is wide.
    const whole = pattern === 'herringbone' || pattern === 'basketweave' ? Math.round(length / width) * width : length
    const offset = layoutOffset(seed)
    this.layout = layout
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    this.boardFrame.set(cos, sin, -sin, cos)
    this.boards.set(width, whole, whole, bevel)
    this.joints.set(seam, offset, 0, 0)
    this.pattern.set(parquetPatterns[pattern], endGrain ? 1 : 0, ...origin)
    this.seamColor.setHex(seamColor)
    // Blocks on end show their rings as the log grew them.
    this.setSawing(!endGrain && sawn)
  }

  private setSawing(sawn: Sawing | false) {
    this.sawing.set(...sawn ? sawings[sawn] : [0, 0, 0, 0] as const)
  }
}
