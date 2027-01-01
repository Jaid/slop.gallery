import type {Node, NodeMaterial} from 'three/webgpu'

import {DataTexture, MeshStandardNodeMaterial, TextureNode} from 'three/webgpu'

// Many branches in a material graph can reference the same node. Visit each once.
export default function fields(material: NodeMaterial) {
  const textures = new Set<DataTexture>
  const seen = new Set<Node>
  const visit = (node: Node) => {
    if (seen.has(node)) {
      return
    }
    seen.add(node)
    if (node instanceof TextureNode && node.value instanceof DataTexture) {
      textures.add(node.value)
    }
    for (const child of node.getChildren()) {
      visit(child)
    }
  }
  visit(material.colorNode!)
  visit(material.normalNode!)
  if (material instanceof MeshStandardNodeMaterial && material.emissiveNode) {
    visit(material.emissiveNode)
  }
  return [...textures]
}
