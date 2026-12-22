import type {LightingModel as LightingModelType, NodeBuilder} from 'three/webgpu'

import {AmbientLight, AmbientLightNode, HemisphereLight, HemisphereLightNode, LightingModel} from 'three/webgpu'

/** takes in nothing to reflect */
const unreflecting = new LightingModel
/** Has ambient and hemisphere lights only light surfaces diffusely, like before Three r188. They stand for the light bounced about a room, while what its metals mirror comes from their environment maps and the screen-space reflections, so reflecting the fill as well washes out the gilding. */
export default function diffuseFillLights() {
  AmbientLight.registerNode(DiffuseAmbientLightNode)
  HemisphereLight.registerNode(DiffuseHemisphereLightNode)
}
/** Sets the light up without its reflections, which it hands to the lighting model of the material. */
function setupDiffuse(builder: NodeBuilder, setup: () => void) {
  const context = builder.context as {lightingModel: LightingModelType}
  const {lightingModel} = context
  context.lightingModel = unreflecting
  setup()
  context.lightingModel = lightingModel
}
class DiffuseAmbientLightNode extends AmbientLightNode {
  override setup(builder: NodeBuilder): undefined {
    setupDiffuse(builder, () => super.setup(builder))
  }
}
class DiffuseHemisphereLightNode extends HemisphereLightNode {
  override setup(builder: NodeBuilder): undefined {
    setupDiffuse(builder, () => super.setup(builder))
  }
}
