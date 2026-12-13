import type {NodeBuilder, NodeFrame, RenderTarget} from 'three/webgpu'

import {FramebufferTexture, NodeUpdateType, Vector2, ViewportSharedTextureNode} from 'three/webgpu'

const size = new Vector2
const scaled = new WeakMap<RenderTarget, FramebufferTexture>
/** A mirror at another resolution needs scratch space of its own, or the shared texture reallocates twice a frame. */
function mirrorCopy(target: RenderTarget) {
  const copy = new FramebufferTexture(target.width, target.height)
  const release = () => {
    target.removeEventListener('dispose', release)
    scaled.delete(target)
    copy.dispose()
  }
  target.addEventListener('dispose', release)
  return copy
}

/** A fresh color copy before each draw, sharing Three’s scratch storage wherever the pass matches the drawing buffer. */
export default class ViewportColorCopy extends ViewportSharedTextureNode {
  override updateBeforeType = NodeUpdateType.OBJECT
  #copy = super.getTextureForReference()

  override getTextureForReference() {
    return this.#copy
  }

  override updateReference({renderer}: NodeBuilder | NodeFrame) {
    const target = renderer!.getRenderTarget()
    renderer!.getDrawingBufferSize(size)
    this.#copy = target && (target.width !== size.x || target.height !== size.y) ? scaled.getOrInsertComputed(target, mirrorCopy) : super.getTextureForReference()
    this.value = this.#copy
    return this
  }
}
