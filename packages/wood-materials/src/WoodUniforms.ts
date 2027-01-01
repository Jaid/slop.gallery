import type {Sawing} from './sawing.ts'
import type {BoardLayout, ParquetLayout, ParquetPattern, WoodFinish} from './WoodFinish.ts'

import {Color, Vector4} from 'three/webgpu'

import {stockLayers, stockYears} from './fieldSizes.ts'
import {sawings} from './sawing.ts'
import {layoutOffset, seedTurn} from './seeds.ts'
import WoodColor from './WoodColor.ts'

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
  /** the timber’s color, which holds the uniforms the graph paints with */
  color = new WoodColor({
    dark: 0xFF_FF_FF,
    light: 0xFF_FF_FF,
    ring: 0xFF_FF_FF,
  })
  /** rays, knots, burl and grime */
  readonly features = new Vector4
  /** the light it gets from its surroundings beyond the scene’s lights, scattered back in its own color, as a linear factor */
  readonly glow = new Color(0, 0, 0)
  /** the seam’s half width, the seed’s offset, whether the boards run unbroken and whether they stand upright on walls, 0 or 1 each */
  readonly joints = new Vector4(0.002, 1_000_003, 0, 0)
  /** the stock’s layer that holds the timber’s kind of rings, whether its vessels only open in spring, 0 or 1, and how strongly pigment streaks it */
  readonly kind = new Vector4
  /** the boards or the parquet as they were last laid by {@link setBoards} or {@link setParquet}, if ever */
  layout?: BoardLayout | ParquetLayout
  /** the parquet’s pattern, see {@link parquetPatterns}, whether its blocks stand on end, 0 or 1, and where it starts in world x and z */
  readonly pattern = new Vector4
  /** how open the pores are, how deep they and the rings are cut and how far a wire brush wore the early wood away */
  readonly relief = new Vector4
  /** how often the stock repeats per meter and how far its rings meander, 1 for as far as they usually do */
  readonly rings = new Vector4
  /** the lean of the sawn faces, its spread and the pith’s distance, see `sawings` */
  readonly sawing = new Vector4
  /** x: how far the finish’s seed turns every piece’s own value, from 0 to 1, which picks another figure from the same timber */
  readonly seed = new Vector4(0, 0, 0, 0)
  /** roughness, gloss, the gloss’ roughness and the grain’s scale */
  readonly surface = new Vector4(0.5, 0, 0.1, 1)

  setAxis(axis: WoodAxis) {
    this.axis.set(...axes[axis])
  }

  setBoards(layout: BoardLayout) {
    const {angle = 0, bevel = 0.003, length: [shortest, longest], sawn = 'flat', seam = 0.0016, seed = 0, walls = 'level', width} = layout
    const unbroken = shortest === Infinity
    if (!(width > 0) || !(shortest > 0) || !(longest >= shortest) || longest === Infinity && !unbroken) {
      throw new RangeError('Boards need a positive width and a shortest length no longer than the longest, both Infinity for unbroken boards.')
    }
    const offset = layoutOffset(seed)
    this.layout = layout
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    // The courses count toward positive x, or z where the boards run along x.
    this.boardFrame.set(cos, sin, Math.abs(sin), sin > 0 ? -cos : cos)
    this.boards.set(width, unbroken ? 1 : shortest, unbroken ? 1 : longest, bevel)
    this.joints.set(seam, offset, unbroken ? 1 : 0, walls === 'upright' ? 1 : 0)
    this.setSawing(sawn)
  }

  setFinish({brushed = 0, gloss = 0, glossRoughness = 0.1, grime = 0, relief = 1, roughness, scale = 1, seed = 0, timber}: WoodFinish) {
    if (!(scale > 0)) {
      throw new RangeError('The grain needs a positive scale.')
    }
    if (!Number.isInteger(seed)) {
      throw new RangeError('The figure’s seed needs to be a whole number.')
    }
    const {growth = 'even'} = timber
    this.color = timber.color
    this.rings.set(timber.rings / stockYears, (timber.meander ?? 6) / 6, 0, 0)
    this.kind.set(stockLayers.indexOf(growth), growth === 'porous' ? 1 : 0, timber.streaks ?? 0.5, 0)
    // Wood that isn’t laid is cut as its timber shows best, toward the pith where it has rays to show.
    if (!this.layout) {
      this.setSawing((timber.rays ?? 0) < 0.5 ? 'flat' : 'quarter')
    }
    this.relief.set(timber.pores, relief, brushed, 0)
    this.features.set(timber.rays ?? 0, timber.knots ?? 0, timber.burl ?? 0, grime)
    this.surface.set(roughness, gloss, glossRoughness, scale)
    this.seed.setX(seedTurn(seed))
  }

  setParquet(layout: ParquetLayout) {
    const {angle = 0, bevel = 0.0022, length, origin = [0, 0], pattern, sawn = 'flat', seam = 0.0008, seed = 0, width} = layout
    if (!(width > 0) || !(length >= width)) {
      throw new RangeError('Parquet needs blocks of a positive width and at least as long.')
    }
    const onEnd = sawn === 'end'
    // Herringbone and basketweave only close when a block is as long as a whole number of them is wide.
    const whole = pattern === 'herringbone' || pattern === 'basketweave' ? Math.round(length / width) * width : length
    const offset = layoutOffset(seed)
    this.layout = layout
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    this.boardFrame.set(cos, sin, -sin, cos)
    this.boards.set(width, whole, whole, bevel)
    this.joints.set(seam, offset, 0, 0)
    this.pattern.set(parquetPatterns[pattern], onEnd ? 1 : 0, ...origin)
    // Blocks on end show their rings as the log grew them.
    this.setSawing(onEnd ? 'flat' : sawn)
  }

  private setSawing(sawn: Sawing) {
    this.sawing.set(...sawings[sawn], 0)
  }
}
