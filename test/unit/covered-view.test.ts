import {expect, test} from 'bun:test'

import {PerspectiveCamera, Vector3} from 'three/webgpu'

import {coverView, freeAspect} from '../../src/lib/rendering/coveredView.ts'

/** where on a canvas of the size a point in front of the camera shows, in pixels from its top left corner */
const onCanvas = (camera: PerspectiveCamera, point: Vector3, width: number, height: number) => {
  const {x, y} = point.clone().project(camera)
  return [(x + 1) / 2 * width, (1 - y) / 2 * height]
}
const points = [new Vector3(0, 0, -5), new Vector3(1.2, 0.4, -5), new Vector3(-0.7, -1, -3)]
// The pixels covered from the left, right, top and bottom.
test.each<[string, number, number, number, number]>([
  ['a panel on the left', 340, 0, 0, 0],
  ['a panel on the right', 0, 360, 0, 0],
  ['two sidebars and a timeline', 320, 320, 0, 300],
  ['panels of different sizes on every side', 320, 90, 48, 210],
])('beside %s, a covered view shows what a canvas only as large as the rest would, at any field of view, zoom and size', (_, left, right, top, bottom) => {
  let width = 1600
  let height = 900
  const camera = new PerspectiveCamera(65, width / height, 0.1, 100)
  coverView(camera, () => ({
    top: top / height,
    bottom: bottom / height,
    left: left / width,
    right: right / width,
  }))
  const check = () => {
    const [freeWidth, freeHeight] = [width - left - right, height - top - bottom]
    const free = new PerspectiveCamera(camera.fov, freeWidth / freeHeight, 0.1, 100)
    free.zoom = camera.zoom
    free.updateProjectionMatrix()
    for (const point of points) {
      const [x, y] = onCanvas(camera, point, width, height)
      const [freeX, freeY] = onCanvas(free, point, freeWidth, freeHeight)
      expect(x).toBeCloseTo(left + freeX, 6)
      expect(y).toBeCloseTo(top + freeY, 6)
      // Whatever reads a pixel back into the world lands on the point again.
      expect(point.clone().project(camera).unproject(camera).distanceTo(point)).toBeLessThan(1e-6)
    }
    expect(freeAspect(camera)).toBeCloseTo(free.aspect, 10)
  }
  check()
  camera.fov = 20
  camera.zoom = 1.5
  camera.updateProjectionMatrix()
  check()
  expect(camera.zoom).toBe(1.5)
  width = 2560
  height = 1440
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  check()
})
test('temporal antialiasing jitters a covered view by the same share of a pixel, and uncovering it leaves nothing behind', () => {
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100)
  const centered = camera.projectionMatrix.clone()
  const uncover = coverView(camera, () => ({
    bottom: 0.3,
    left: 0.2,
  }))
  const covered = camera.projectionMatrix.clone()
  const [x, y] = onCanvas(camera, points[1], 1600, 900)
  camera.setViewOffset(1600, 900, 0.3, -0.2, 1600, 900)
  const [jitteredX, jitteredY] = onCanvas(camera, points[1], 1600, 900)
  expect(x - jitteredX).toBeCloseTo(0.3, 6)
  expect(y - jitteredY).toBeCloseTo(-0.2, 6)
  camera.clearViewOffset()
  expect(camera.projectionMatrix.equals(covered)).toBe(true)
  uncover()
  expect(camera.projectionMatrix.equals(centered)).toBe(true)
  camera.fov = 40
  camera.updateProjectionMatrix()
  expect(camera.projectionMatrix.elements[8]).toBe(0)
  expect(freeAspect(camera)).toBe(16 / 9)
})
