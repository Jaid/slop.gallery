import type {CanvasTarget, NodeBuilder, NodeFrame, RenderTarget} from 'three/webgpu'

import {ViewportDepthTextureNode} from 'three/webgpu'

/** One scratch depth texture per render target, including the reflection’s own. */
const scratch = new ViewportDepthTextureNode

/**
 * Copies the depth just before a draw, into storage the next draw can overwrite. Use only where every sample of that copy is in the same draw.
 * Three normally keys the once-per-render copy by the texture. Here the storage is shared but the copy is not: two balls can have written different depths, while two samples of the same ball must see the same depth.
 */
export default class SharedViewportDepthNode extends ViewportDepthTextureNode {
  override getTextureForReference(reference: CanvasTarget | RenderTarget | null = null) {
    return scratch.getTextureForReference(reference)
  }

  override updateReference(state: NodeBuilder | NodeFrame) {
    super.updateReference(state)
    return this.getBase()
  }
}
