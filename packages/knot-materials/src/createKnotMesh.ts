import type {KnotGeometries} from './geometry.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {Mesh} from 'three/webgpu'

import KnotMaterial from './lib/KnotMaterial.ts'

/** Preserve one geometry, as finely cut as the material asks for, and one transform for every pass of the shell and its optional solid interior. Material owns the lifetimes of both materials, the caller those of the geometries. */
export default function createKnotMesh(geometries: KnotGeometries, material: MeshPhysicalNodeMaterial) {
  if (!(material instanceof KnotMaterial)) {
    return new Mesh(geometries.get(), material)
  }
  const geometry = geometries.get(material.segments)
  const mesh = new Mesh(geometry, material)
  mesh.count = material.passes
  if (material.coreMaterial) {
    const core = new Mesh(geometry, material.coreMaterial)
    core.name = material.coreMaterial.name
    core.raycast = () => {}
    core.frustumCulled = false
    mesh.add(core)
  }
  return mesh
}
