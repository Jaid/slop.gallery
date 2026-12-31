import type PortalVisuals from '#src/lib/gallery/fusion/PortalVisuals.ts'
import type {GalleryRenderer} from '#src/lib/rendering/GalleryRenderer.ts'
import type {Texture} from 'three/webgpu'

import {Mesh} from 'three/webgpu'

/** the image of an ingredient: its texture once it is decoded, or nothing once it failed to */
export type Avatar = {
  settled: boolean
  texture?: Texture<{
    height: number
    width: number
  }>
}

/**
 * Tells once a fusion’s portal has loaded everything it shows until it brews, which the fusion’s first beat waits for: its disc with every portal ring in it, its inhalation, its trails and tethers and the rest of its own parts, whose pipelines have to compile unless a preparation drew them ahead, and its avatars, the images of the ingredients, which have to decode and upload, or the contents of an orb.
 * Until then every part has to draw, as nothing compiles for what doesn’t, which at no size and without energy covers no pixel, see `PortalVisuals`.
 */
export default class PortalLoading {
  private readonly parts: Array<Mesh> = []
  private readonly renderer?: GalleryRenderer
  /** stops watching the parts, see `GalleryRenderer.watch` */
  private readonly unwatch: Array<() => void> = []
  /** how many avatars the portal held as it last drew, which uploaded them */
  private uploaded = 0
  private readonly visuals: PortalVisuals

  /** @param renderer tells once a part draws; without one, every part counts as compiled */
  constructor(visuals: PortalVisuals, renderer?: GalleryRenderer) {
    this.visuals = visuals
    this.renderer = renderer
    visuals.root.traverse(part => {
      // The strike’s ripple runs before the first beat and hides by itself.
      if (part instanceof Mesh && part !== visuals.ripple) {
        this.parts.push(part as Mesh)
      }
    })
    if (renderer) {
      this.unwatch.push(...this.parts.map(part => renderer.watch(part)))
    }
  }

  /** whether the paint draws, which only then starts to peel off the work */
  get painted() {
    return this.compiled(this.visuals.pigment.mesh)
  }

  dispose() {
    for (const stop of this.unwatch.splice(0)) {
      stop()
    }
  }

  /** Whether all of it has loaded, asked once per frame: every part draws, and so did every one of the `avatars` in the frame before. */
  done(avatars: ReadonlyArray<Avatar>) {
    const {core} = this.visuals
    const textures = avatars.map(({texture}) => texture).filter(texture => texture !== undefined)
    // The disc keeps them at hand for the confluence, so they upload as it draws.
    for (const [index, image] of core.ingredients.entries()) {
      if (textures[index]) {
        image.show(textures[index])
      }
    }
    const uploaded = this.uploaded >= Math.min(textures.length, core.ingredients.length)
    this.uploaded = textures.length
    return uploaded && avatars.every(({settled}) => settled) && (!core.contents || core.canFill) && this.parts.every(part => this.compiled(part))
  }

  private compiled(part: Mesh) {
    return !this.renderer || this.renderer.compiled(part)
  }
}
