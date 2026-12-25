import type {Sawing} from './sawing.ts'

/**
 * What a kind of wood looks like as it grew, every value of which a {@link WoodMaterial} takes as a uniform, so all timbers share one shader.
 *
 * Distances are in meters of the grain: along the fibers and across them, through the growth rings.
 */
export type Timber = {
  /** the swirling eyes and curls of burl, from none at 0 to all over at 1 */
  burl?: number
  /** the figure’s darker wood, an sRGB hex number */
  dark: number
  /** how strongly the figure swings between the dark and the light wood, from not at all at 0 to fully at 1, 0.7 by default */
  figure?: number
  /** dark knots, the rings swirling round each, from none at 0 to one in every 0.8 m² of the grain at 1 */
  knots?: number
  /** the figure’s lighter wood, the early wood of a growth ring */
  light: number
  /** how far the growth rings wander from straight, in radians of their wave, 6 by default */
  meander?: number
  /** how strongly the open pores stipple the surface, from closed at 0 to coarse at 1 */
  pores: number
  /** the glossy flecks of the medullary rays, as quartersawn oak shows them, from none at 0 */
  rays?: number
  /** the thin, dark late wood between the growth rings */
  ring: number
  /** how thin the late wood lines are, from broad bands at 0 to hairlines at 1, 0.5 by default */
  ringFineness?: number
  /** how densely the growth rings lie, as the radians their wave turns through across a meter of the grain: 2π is one ring per meter */
  rings: number
  /** a name for debugging and telemetry */
  title: string
  /** how much the pieces cut from it differ in tone, 0.1 by default */
  variation?: number
}

/** A {@link Timber} as it was finished: oiled, waxed, lacquered or stained. */
export type WoodFinish = {
  /** how far a wire brush wore the soft early wood away between the growth rings, from not at all at 0, by default, to deeply at 1 */
  brushed?: number
  /** a clear coat over the wood, from an oiled, satin surface at 0 to a high French polish at 1 */
  gloss?: number
  /** how blurry the clear coat’s own reflections are, 0.1 by default */
  glossRoughness?: number
  /** how much the hollows a mask tells of have darkened with old wax and dust, 0 to 1 */
  grime?: number
  /** how strongly it reflects its environment, 0.6 by default */
  reflections?: number
  /** how deep its pores and rings are cut, 1 by default */
  relief?: number
  /** how blurry its reflections are, from a mirror at 0 to matte at 1 */
  roughness: number
  /** how large the grain is drawn, its rings, pores, figure, knots and burl alike, 1 by default: 0.5 draws all of it half as large, for small pieces like a tool’s handle */
  scale?: number
  /** picks another figure from the same timber, its knots, burl, meander and the tone of every piece elsewhere, a whole number, 0 by default, which the environment’s seed (`setEnvironmentSeed`) and a mesh’s own (`userData.woodSeed`) add to */
  seed?: number
  /** a stain over the timber, multiplying its color, an sRGB hex number, white for none */
  stain?: number
  timber: Timber
  /** a name for debugging and telemetry, the timber’s by default */
  title?: string
}

/** How boards are cut and laid, in world meters, see `WoodMaterialOptions.boards`. */
export type BoardLayout = {
  /** turns the boards on floors, ceilings and slopes round y, from x toward z, in radians, like π/4 for boards laid diagonally, 0 by default */
  angle?: number
  /** the world axis the boards run along on floors, ceilings and slopes */
  axis: 'x' | 'z'
  /** the eased edge of every board */
  bevel: number
  /** the shortest and the longest board in a course, both `Infinity` for boards that run unbroken, like a wall’s lining from floor to ceiling */
  length: readonly [number, number]
  /** how the boards were sawn from their logs, each a little differently, `flat` by default, or `false` for the timber’s plain, straight figure, which is cheaper to draw */
  sawn?: Sawing | false
  /** half the width of the dark joint between boards */
  seam: number
  /** the color in the joints, an sRGB hex number */
  seamColor: number
  /** decorrelates two surfaces that share a layout */
  seed: number
  /** how the boards lie on faces within 15° of upright, whichever way they face: `level` along the face, by default, or `upright`, so one layout lines every wall of a room */
  walls?: 'level' | 'upright'
  /** how wide a board is */
  width: number
}

/** the ways parquet can be laid */
export type ParquetPattern = 'basketweave' | 'blocks' | 'chevron' | 'herringbone'

/** How parquet’s blocks are cut and laid, in world meters, see `WoodMaterialOptions.parquet`. */
export type ParquetLayout = {
  /** turns the pattern round y, from x toward z, in radians, like π/4 for herringbone that zigzags along x, 0 by default */
  angle?: number
  /** the eased edge of every block */
  bevel: number
  /** stands the blocks on end, so the floor shows their rings as arcs round the pith, like a workshop’s */
  endGrain?: boolean
  /** how long a block is, along its middle; herringbone and basketweave round it to whole widths */
  length: number
  /** where the pattern starts, in world x and z, the world’s origin by default */
  origin?: readonly [x: number, z: number]
  pattern: ParquetPattern
  /** how the blocks were sawn from their logs, `flat` by default, or `false` for the timber’s plain, straight figure, as for boards; blocks on end aren’t */
  sawn?: Sawing | false
  /** half the width of the dark joint between blocks */
  seam: number
  /** the color in the joints, an sRGB hex number */
  seamColor: number
  /** decorrelates two surfaces that share a layout */
  seed: number
  /** how wide a block is */
  width: number
}
