import type KnotMaterial from './lib/KnotMaterial.ts'
import type {KnotEntry} from './types.ts'
import type {BufferGeometry, Mesh} from 'three/webgpu'

import {MeshBVH} from 'three-mesh-bvh'

import {KnotGeometries} from './geometry.ts'

export type KnotResourceEntry = Pick<KnotEntry, 'displacement' | 'id'>

/** What all knots share: one hull, one tree for raycasts and the meshes their materials ask for. */
export default class KnotResources {
  readonly colliderVertices: Float32Array
  readonly raycast: Mesh['raycast']
  private readonly geometries = new KnotGeometries
  private readonly reliefs = new Map<BufferGeometry, Map<number, BufferGeometry>>
  constructor() {
    const base = this.geometries.get()
    // Rays meet the undisplaced surface, which one indirect tree over the default mesh
    // tells closely enough for every knot, however finely its own mesh is cut.
    const bounds = new MeshBVH(base, {
      indirect: true,
      setBoundingBox: false,
    })
    this.raycast = function (this: Mesh, raycaster, intersects) {
      bounds.raycastObject3D(this, raycaster, intersects)
    }
    // Rapier builds a convex hull from the undisplaced surface. Shader displacement
    // is represented separately as contact skin, preserving its conservative bound
    // without turning the whole bounding box into solid collision geometry.
    this.colliderVertices = new Float32Array(base.getAttribute('position').array)
  }

  dispose() {
    for (const reliefs of this.reliefs.values()) {
      for (const geometry of reliefs.values()) {
        geometry.dispose()
      }
    }
    this.reliefs.clear()
    this.geometries.dispose()
  }

  /** The mesh as finely cut as the material asks for, with culling bounds the entry’s displacement stays within. Knots that agree on both share it. */
  geometryOf({displacement = 0}: Pick<KnotEntry, 'displacement'>, {segments}: Pick<KnotMaterial, 'segments'>) {
    const base = this.geometries.get(segments)
    if (!displacement) {
      return base
    }
    const reliefs = this.reliefs.getOrInsertComputed(base, () => new Map)
    return reliefs.getOrInsertComputed(displacement, () => {
      const geometry = base.clone()
      geometry.boundingBox!.expandByScalar(displacement)
      geometry.computeBoundingSphere()
      geometry.boundingSphere!.radius += displacement
      return geometry
    })
  }
}
