import type {Camera, Vector3} from 'three/webgpu'

import {Frustum, Matrix4} from 'three/webgpu'

const frustum = new Frustum
const viewProjection = new Matrix4

/** Whether the point of the world lies in the camera’s view, as its matrices have it now, whatever stands in front of the point. */
export default function inView(camera: Camera, point: Vector3) {
  viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth)
  return frustum.containsPoint(point)
}
