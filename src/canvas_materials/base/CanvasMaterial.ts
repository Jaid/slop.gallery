import type {Amount, CanvasSize, CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {CanvasParameters, ShaderParameters} from '../lib/shaderParameters.ts'
import type {Texture} from 'three/webgpu'

import {mix, output, uniform, vec4} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import frameStudio from '#src/frames/lib/materials/frameStudio.ts'

import {canvasSurface} from '../lib/canvasSurface.ts'

/** what a material paints its fields with */
export type FieldAmounts<Material> = {
  /** The amount of the field: a uniform of the work’s value where it is a shader parameter, otherwise the field itself. */
  of: (field: keyof Material & string) => Amount
}

/**
 * A kind of surface a work’s image is painted or printed on, like linen, cotton rag or watered silk, which shows over the flat image the way the work’s image plane would catch the light.
 *
 * The fields a material lists as {@link shaderParameters} each work may set for itself; the others hold for every work alike.
 *
 * A canvas material shades the image plane physically, lit by the room and mirroring the dim gallery its frames mirror, and then mixes that over the flat image, which every other work shows unlit, by its {@link strength}: a faint finish keeps the image’s own colors and only adds its relief and its sheen. The image plane lies around the image’s middle facing +z, in meters, so a material builds its features at their real size on a work of any size, and whatever it reads from the image, like a blur, a contour’s width or the strokes laid along it, it measures in meters as well.
 */
export default abstract class CanvasMaterial {
  /** a sentence on what it looks like and what it is made of */
  abstract readonly description: string
  /** how large its features are against the size they were made at */
  readonly scale: number = 1
  /** its fields each work may set for itself within a range, which its shader reads as uniforms, so works with differing values share its pipeline; the fields hold the values of every work that sets none, see `lib/shaderParameters.ts` */
  readonly shaderParameters: ShaderParameters = {}
  /** how much of the lit finish shows over the flat image, 0 for the image alone and 1 for the finish as it was made */
  abstract readonly strength: number
  abstract readonly title: string
  /** how much of the lit surface the finish mixes over the flat image at full strength */
  protected readonly weight: number = 1

  /** what in the work’s surroundings changes how it looks, in the order of `influenceBases`, each with how it does on the material as it ships; every material answers the light and paints the image */
  abstract get influences(): ReadonlyArray<Influence>

  /** A material of its own for an image plane showing the texture over `size`, which goes with whatever the material made from it, with the values the work sets for its shader parameters. */
  createMaterial(map: Texture, size: CanvasSize, parameters: CanvasParameters = {}) {
    const material = new MeshPhysicalNodeMaterial({
      toneMapped: false,
      envMap: frameStudio,
      envMapIntensity: 0.7,
    })
    const field = (name: string) => Reflect.get(this, name) as number
    const uniforms = new Map(Object.keys(this.shaderParameters).map(name => [name, uniform(parameters[name] ?? field(name))]))
    const fields: FieldAmounts<this> = {of: name => uniforms.get(name) ?? field(name)}
    const surface = canvasSurface(map, size, fields.of('scale'))
    // The lit surface shows the image unless the finish paints a color of its own, rather than a white plane.
    material.colorNode = surface.image
    this.paint(material, surface, fields)
    // Mixed in linear light after the shading, so the relief and the reflected light both go along.
    material.outputNode = vec4(mix(surface.image, output.rgb, this.strength * this.weight), output.a)
    return material
  }

  /** Paints the finish onto the material: its color, normals, roughness and whatever else the surface has, each field as `fields` has it. */
  protected abstract paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, fields: FieldAmounts<this>): void
}
