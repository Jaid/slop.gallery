import type {Node, Texture} from 'three/webgpu'

import {float} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {lightIndoors} from '#src/lib/materials/lights/index.ts'

/** Wool on the floor of the Lodge, which owns the textures it reads. */
export default abstract class WoolMaterial extends MeshPhysicalNodeMaterial {
  private readonly textures: Array<Texture> = []

  constructor(name: string) {
    super({
      name,
      // Pile scatters back toward the light and looks flatter than a Lambertian surface (EON).
      diffuseRoughness: 1,
      roughness: 0.95,
      envMapIntensity: 0.1,
      // Its scales hardly shine, which would veil the dark dyes in the color of the fire from a low eye.
      specularIntensity: 0.2,
    })
    // The Lodge is underground, out of reach of the gallery’s sun.
    lightIndoors(this)
  }

  override dispose() {
    for (const texture of this.textures) {
      texture.dispose()
    }
    super.dispose()
  }

  /** Colors the wool, whose loose fibers glow in the same color against the light, as strongly as `fuzz` says. */
  protected dye(color: Node<'vec3'>, fuzz: number) {
    this.colorNode = color
    this.sheenNode = color.mul(fuzz)
    this.sheenRoughnessNode = float(0.6)
  }

  /** Releases the texture along with the material. */
  protected own<T extends Texture>(texture: T) {
    this.textures.push(texture)
    return texture
  }
}
