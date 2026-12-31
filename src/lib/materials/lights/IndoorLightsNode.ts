import type {Light, LightsNode, NodeBuilder} from 'three/webgpu'

import BatchedLightsNode from './base/BatchedLightsNode.ts'

// The gallery’s sun is not shadowed as far as the enclosed rooms, so it would shine through every ceiling.
const reachesIndoors = (light: Light) => !('isDirectionalLight' in light && light.isDirectionalLight)

/**
 * Lights enclosed rooms with every scene light except the sun. Three rebuilds materials when the unbatched lights change, so we filter them at build time. The point lights can come and go without a rebuild, so their batch must be ready even if the room starts dark.
 */
export default class IndoorLightsNode extends BatchedLightsNode {
  private source?: LightsNode

  constructor() {
    super()
    this.ensurePointBatch()
  }

  // Three only sets up lighting for nodes that report lights, before we know the scene’s lights.
  override get hasLights() {
    return true
  }

  override getHash(builder: NodeBuilder) {
    this.sync(builder)
    return super.getHash(builder)
  }

  protected override liveLights() {
    // Only the point batch reads this list and it already filters out every other kind of light.
    return this.source?.getLights() ?? []
  }

  override setup(builder: NodeBuilder) {
    this.sync(builder)
    return super.setup(builder)
  }

  private sync(builder: NodeBuilder) {
    const scene = (builder as NodeBuilder & {lightsNode: LightsNode | null}).lightsNode
    if (scene && scene !== this) {
      this.source = scene
      this.setLights(scene.getLights().filter(reachesIndoors))
    }
  }
}
