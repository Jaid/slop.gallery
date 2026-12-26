import {expect, test} from 'bun:test'

import {PerspectiveCamera, Vector3} from 'three/webgpu'

import inView from '../../src/lib/rendering/inView.ts'

test('a point is in view up to the edges of the canvas, whichever way the camera looks, and never behind it', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 100)
  camera.position.set(3, 1.6, -2)
  // Half as high as the view reaches 4 m ahead.
  const reach = 4 * Math.tan(Math.PI / 6)
  for (const yaw of [0, 1, 2.5, -2]) {
    camera.rotation.y = yaw
    camera.updateMatrixWorld()
    /** whether the camera sees the point as far across and up its view as shares of its half width and height, that many meters ahead */
    const sees = (across: number, up: number, ahead = 4) => inView(camera, camera.localToWorld(new Vector3(across * reach * camera.aspect, up * reach, -ahead)))
    expect(sees(0, 0)).toBe(true)
    for (const side of [-1, 1]) {
      expect(sees(0.99 * side, 0)).toBe(true)
      expect(sees(0, 0.99 * side)).toBe(true)
      expect(sees(1.01 * side, 0)).toBe(false)
      expect(sees(0, 1.01 * side)).toBe(false)
    }
    expect(sees(0, 0, -4)).toBe(false)
    expect(sees(0.5, 0.5, -4)).toBe(false)
  }
})
