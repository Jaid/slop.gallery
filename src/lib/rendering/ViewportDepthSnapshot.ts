import type {CanvasTarget, EventDispatcher, RenderTarget, Texture} from 'three/webgpu'

import {ViewportDepthTextureNode} from 'three/webgpu'

/** A depth copy per target, kept across draws of one material or a disc and its filling. Unlike scratch depth, it survives other objects drawn in between. */
export default class ViewportDepthSnapshot extends ViewportDepthTextureNode {
  readonly #copies = new Map<Texture, () => void>

  override dispose() {
    for (const release of this.#copies.values()) {
      release()
    }
    super.dispose()
  }

  override getTextureForReference(reference: CanvasTarget | RenderTarget | null = null): Texture {
    // A sampled node may draw first. Keep ownership on the original, whichever sample requests the copy.
    const base = this.getBase()
    if (base !== this) {
      return (base as ViewportDepthSnapshot).getTextureForReference(reference)
    }
    const copy = super.getTextureForReference(reference)
    // A settings change can replace the scene pass long before the pane leaves the world.
    if (!this.#copies.has(copy)) {
      const target: EventDispatcher<{dispose: object}> | null = reference
      const release = () => {
        target?.removeEventListener('dispose', release)
        this.#copies.delete(copy)
        copy.dispose()
      }
      this.#copies.set(copy, release)
      target?.addEventListener('dispose', release)
    }
    return copy
  }
}
