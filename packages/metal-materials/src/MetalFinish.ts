/** A color as an sRGB hex number, like `0xC9A86A`, or as linear RGB components, like measured reflectances. */
export type MetalTint = readonly [red: number, green: number, blue: number] | number

/**
 * What a metal looks like, every value of which a {@link MetalMaterial} takes as a uniform, so all finishes share one shader.
 *
 * Distances and scales are in the mesh’s local meters: the patterns stay on an object that moves.
 */
export type MetalFinish = {
  /** the polished metal’s reflectance at normal incidence, which is all the color a metal has */
  color: MetalTint
  /** fine, stretched streaks: the brushing of satin steel, the rings a lathe leaves round a turned post or the grain of a casting */
  grain?: {
    /** how far the relief rises and falls, in meters */
    depth: number
    /** how many streaks run along x, y and z per meter: brushing along y has a low y and high x and z, turning rings round y a high y */
    frequency: readonly [x: number, y: number, z: number]
    /** how much rougher the streaks make the polish */
    roughness: number
  }
  /** what gathers in the hollows a mask tells of, like dirt and old size in carving, verdigris on bronze or rust in pits */
  grime?: {
    /** how thickly it gathers in the deepest hollows, up to 1 */
    amount: number
    color: MetalTint
    /** how much of it is metal, 0 by default */
    metalness?: number
    roughness: number
  }
  /** the dimples of a hammered sheet */
  hammer?: {
    /** how deep the dimples are, in meters */
    depth: number
    /** how much rougher the dimples’ rims are than their middles */
    roughness: number
    /** how many dimples fit in a meter */
    scale: number
  }
  /** a clear coat over the metal, which adds a crisp white glint and the depth of a coated finish */
  lacquer?: {
    /** how strong the coat is, up to 1 */
    amount: number
    /** how blurry the coat’s own reflections are */
    roughness: number
  }
  /** how much of the surface is bare metal rather than a dark scale or oxide over it that takes the light diffusely, 1 by default */
  metalness?: number
  /** clouds of another surface on the metal, like verdigris on brass, the dark blotches of an unoiled blade or a rusty bloom on iron, with fine freckles of it besides */
  patina?: {
    /** the patina’s color, its reflectance where it is metal */
    color: MetalTint
    /** how much of the metal it covers, from nothing at 0 to all of it at 1 */
    coverage: number
    /** how many fine freckles of it sprinkle the metal between its clouds, from none at 0 */
    freckles?: number
    /** how much of the patina is metal */
    metalness: number
    /** how opaque the patina is, up to 1 by default */
    opacity?: number
    roughness: number
    /** how many clouds fit in a meter */
    scale: number
    /** how gradually its clouds fade out at their edges, 0.06 by default */
    softness?: number
  }
  /** how much smoother the points a mask tells are polished are, like burnished ridges, 0.14 by default */
  polish?: number
  /** how strongly it reflects its environment, 0.5 by default */
  reflections?: number
  /** how blurry its reflections are, from a mirror at 0 to matte at 1 */
  roughness: number
  /** a name for debugging and telemetry */
  title: string
  /** broad, soft patches where the polish has dulled between cleanings, slightly browner, darker and blurrier */
  wear?: {
    /** how strongly the worn patches show, up to 1 */
    amount: number
    /** the reflectance where it is worn */
    color: MetalTint
    /** how much rougher the worn patches are */
    roughness: number
    /** how many patches fit in a meter */
    scale: number
  }
}
