import type {Sawing} from './sawing.ts'
import type WoodColor from './WoodColor.ts'

/** How a timber grows its rings: `porous` opens a band of wide vessels every spring, like oak, ash and elm, `soft` darkens toward autumn and starts over pale in a crisp edge, like pine and every conifer, and `even` only draws a fine line where growth stopped, like walnut, cherry and maple. */
export type GrowthRings = 'even' | 'porous' | 'soft'

/**
 * What a kind of wood looks like as it grew, every value of which a {@link WoodMaterial} takes as a uniform, so all timbers share one shader.
 *
 * Distances are in meters of the grain: along the fibers and across them, through the growth rings.
 */
export type Timber = {
  /** the swirling eyes and curls of burl, from none at 0 to all over at 1 */
  burl?: number
  color: WoodColor
  /** how its growth rings look, `even` by default */
  growth?: GrowthRings
  /** dark knots, the rings swirling round each, from none at 0 to one in every 0.8 m² of the grain at 1 */
  knots?: number
  /** how far the fibers and the growth rings wander from straight, 6 by default */
  meander?: number
  /** how strongly the open pores stipple the surface, from closed at 0 to coarse at 1 */
  pores: number
  /** the glossy flecks of the medullary rays, as quartersawn oak shows them, from none at 0 */
  rays?: number
  /** how many growth rings lie on a meter of the log, from its pith outward */
  rings: number
  /** how strongly runs of years differ in color, from not at all at 0 to the wild bands of rosewood and cocobolo at 1.5, 0.5 by default */
  streaks?: number
  /** a name for debugging and telemetry */
  title: string
}

/** A {@link Timber} as it was finished: oiled, waxed, lacquered or brushed. */
export type WoodFinish = {
  /** how far a wire brush wore the soft early wood away between the growth rings, from not at all at 0, by default, to deeply at 1 */
  brushed?: number
  /** a clear coat over the wood, from an oiled, satin surface at 0 to a high French polish at 1 */
  gloss?: number
  /** how blurry the clear coat’s own reflections are, 0.1 by default */
  glossRoughness?: number
  /** how much the hollows a mask tells of have darkened with old wax and dust, 0 to 1 */
  grime?: number
  /** how deep its pores and rings are cut, 1 by default */
  relief?: number
  /** how blurry its reflections are, from a mirror at 0 to matte at 1 */
  roughness: number
  /** how large the grain is drawn, its rings, pores, figure, knots and burl alike, 1 by default: 0.5 draws all of it half as large, for small pieces like a tool’s handle */
  scale?: number
  /** picks another figure from the same timber, its knots, burl, meander and the tone of every piece elsewhere, a whole number, 0 by default, which the environment’s seed (`setEnvironmentSeed`) and a mesh’s own (`userData.woodSeed`) add to */
  seed?: number
  timber: Timber
  /** a name for debugging and telemetry, the timber’s by default */
  title?: string
}

/** How boards are cut and laid, in world meters, see `WoodMaterialOptions.boards`. */
export type BoardLayout = {
  /** which way the boards run on floors, ceilings and slopes, in radians round y, from x toward z: along x at 0, by default, along z at π/2 and diagonally at π/4 */
  angle?: number
  /** how wide the eased edge of every board is, 0.003 by default */
  bevel?: number
  /** the shortest and the longest board in a course, both `Infinity` for boards that run unbroken, like a wall’s lining from floor to ceiling */
  length: readonly [number, number]
  /** how the boards were sawn from their logs, each a little differently, `flat` by default */
  sawn?: Sawing
  /** half the width of the dark joint between boards, 0.0016 by default */
  seam?: number
  /** decorrelates two surfaces that share a layout, a whole number, 0 by default */
  seed?: number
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
  /** how wide the eased edge of every block is, 0.0022 by default */
  bevel?: number
  /** how long a block is, along its middle; herringbone and basketweave round it to whole widths */
  length: number
  /** where the pattern starts, in world x and z, the world’s origin by default */
  origin?: readonly [x: number, z: number]
  pattern: ParquetPattern
  /** how the blocks were sawn from their logs, as for boards, `flat` by default, or `end` for blocks stood on end, whose rings show as arcs round the pith, like a workshop’s floor */
  sawn?: Sawing | 'end'
  /** half the width of the dark joint between blocks, 0.0008 by default */
  seam?: number
  /** decorrelates two surfaces that share a layout, a whole number, 0 by default */
  seed?: number
  /** how wide a block is */
  width: number
}
