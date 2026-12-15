import type {Amount, CanvasSize} from '../lib/canvasSurface.ts'
import type {ImageMaps} from '../lib/imageMaps.ts'
import type {Influence} from '../lib/influence.ts'
import type {CanvasParameters, ShaderParameters} from '../lib/shaderParameters.ts'
import type {NodeMaterial, Texture} from 'three/webgpu'

import {uniform} from 'three/tsl'

/** what a material paints its fields with */
export type FieldAmounts<Material> = {
  /** The amount of the field: a uniform of the work’s value where it is a shader parameter, otherwise the field itself. */
  of: (field: keyof Material & string) => Amount
}

/**
 * A kind of surface a work’s image is painted or printed on, like linen, cotton rag or watered silk, with whatever else it shows over it, like the fairy lights a Christmas Orb’s result switches on or the ghosts a Spook Orb’s result reveals.
 *
 * Each but one is a finish shading the image plane in the room’s light (`LitCanvasMaterial.ts`), and one may extend another, like the blinking lights the snow crust; a material that shows the image otherwise extends this class directly, like the Spook Orb’s `haunted`, which shows it flat and unlit, as a work without a canvas material does, with nothing but its ghosts over it.
 * The fields a material lists as {@link shaderParameters} each work may set for itself; the others hold for every work alike.
 */
export default abstract class CanvasMaterial {
  /** a sentence on what it looks like and what it is made of */
  abstract readonly description: string
  /** how large its features are against the size they were made at */
  readonly scale: number = 1
  /** its fields each work may set for itself within a range, which its shader reads as uniforms, so works with differing values share its pipeline; the fields hold the values of every work that sets none, see `lib/shaderParameters.ts` */
  readonly shaderParameters: ShaderParameters = {}
  abstract readonly title: string

  /** what in the work’s surroundings changes how it looks, in the order of `influenceBases`, each with how it does on the material as it ships; every material paints the image */
  abstract get influences(): ReadonlyArray<Influence>

  /** A material of its own for an image plane showing the texture over `size`, which goes with whatever the material made from it, with the values the work sets for its shader parameters and the maps its image came with, if any, which only some materials read, like a light map or a ghost map. */
  abstract createMaterial(map: Texture, size: CanvasSize, parameters?: CanvasParameters, maps?: ImageMaps): NodeMaterial

  /** Each field as the material paints with it: a uniform of the work’s value, or of the field’s where it sets none, for a shader parameter, so works with differing values share one pipeline, and the field itself otherwise. */
  protected fieldsOf(parameters: CanvasParameters): FieldAmounts<this> {
    const field = (name: string) => Reflect.get(this, name) as number
    const uniforms = new Map(Object.keys(this.shaderParameters).map(name => [name, uniform(parameters[name] ?? field(name))]))
    return {of: name => uniforms.get(name) ?? field(name)}
  }
}
