import type {PortraitFrameId} from '../../../src/frames/index.ts'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import {frames} from '../../../src/frames/index.ts'

export const halfWidth = 0.8
export const halfHeight = 0.45

/** Probe the actual triangles, with their material groups and face culling, rather than a shader’s impression of relief. */
export default function frameSpecimen(id: PortraitFrameId, budget: number, width = halfWidth * 2, height = halfHeight * 2) {
  const frame = frames[id]
  const geometry = frame.createGeometry(width, height, budget)
  const mesh = new Mesh(geometry, frame.materials)
  const ray = new Raycaster
  return {
    cast(x: number, y: number, back = false) {
      const from = back ? -1 : 1
      ray.set(new Vector3(x, y, from), new Vector3(0, 0, -from))
      return ray.intersectObject(mesh, false)
    },
    geometry,
    [Symbol.dispose]: () => geometry.dispose(),
  }
}
