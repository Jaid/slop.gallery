import {screenUV} from 'three/tsl'
import {DepthTexture, FramebufferTexture, Mesh, MeshBasicNodeMaterial, PlaneGeometry, ViewportDepthTextureNode, ViewportTextureNode} from 'three/webgpu'

import {drawOrder} from './drawOrder.ts'

/** The view and its depth as the room alone has them, before the solid things the portals hold draw, for their lenses to show what lies behind those. The first {@link Backdrop} to draw in a render copies both, and every portal reads the same copy. */
export const backdrop = {
  depth: new ViewportDepthTextureNode(screenUV, null, new DepthTexture),
  view: new ViewportTextureNode(screenUV, null, new FramebufferTexture),
}

/** Has the {@link backdrop} copied right when it draws, after the room and before what the portal holds (see `drawOrder`). It covers no pixel itself. */
export default class Backdrop extends Mesh<PlaneGeometry, MeshBasicNodeMaterial> {
  constructor() {
    const material = new MeshBasicNodeMaterial({
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    material.name = 'fusion-backdrop'
    // Three copies what a material reads of the view as that draws.
    material.colorNode = backdrop.view.rgb.mul(backdrop.depth.x)
    super(new PlaneGeometry, material)
    this.name = 'fusion-backdrop'
    this.renderOrder = drawOrder.backdrop
    this.frustumCulled = false
    this.scale.setScalar(0)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
