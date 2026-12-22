import {expect, test} from 'bun:test'

import {PerspectiveCamera, Vector3} from 'three/webgpu'

import {coverView, freeAspect} from '../../src/lib/rendering/coveredView.ts'

/** where on a canvas of the width a point in front of the camera shows, in pixels from its left */
const across = (camera: PerspectiveCamera, point: Vector3, width: number) => (point.clone().project(camera).x + 1) / 2 * width
test('a covered view centers on the rest of the canvas and shows there what a canvas only that wide would, at any field of view, zoom and size', () => {
  const height = 900
  const covered = 340
  let width = 1600
  const camera = new PerspectiveCamera(65, width / height, 0.1, 100)
  coverView(camera, () => covered / width)
  const points = [new Vector3(0, 0, -5), new Vector3(1.2, 0.4, -5), new Vector3(-0.7, -1, -3)]
  const check = () => {
    const narrow = new PerspectiveCamera(camera.fov, (width - covered) / height, 0.1, 100)
    narrow.zoom = camera.zoom
    narrow.updateProjectionMatrix()
    for (const point of points) {
      expect(across(camera, point, width)).toBeCloseTo(covered + across(narrow, point, width - covered), 6)
      expect(point.clone().project(camera).y).toBeCloseTo(point.clone().project(narrow).y, 10)
    }
    expect(across(camera, points[0], width)).toBeCloseTo((covered + width) / 2, 6)
    expect(freeAspect(camera)).toBeCloseTo(narrow.aspect, 10)
  }
  check()
  camera.fov = 20
  camera.zoom = 1.5
  camera.updateProjectionMatrix()
  check()
  width = 2560
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  check()
})
test('the shift survives the view offset temporal antialiasing sets and clears every frame, and leaves nothing behind once the view is uncovered', () => {
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100)
  const centered = camera.projectionMatrix.clone()
  const uncover = coverView(camera, () => 0.2)
  const shifted = camera.projectionMatrix.clone()
  camera.setViewOffset(1600, 900, 0.3, -0.2, 1600, 900)
  expect(camera.projectionMatrix.equals(shifted)).toBe(false)
  camera.clearViewOffset()
  expect(camera.projectionMatrix.equals(shifted)).toBe(true)
  uncover()
  expect(camera.projectionMatrix.equals(centered)).toBe(true)
  camera.fov = 40
  camera.updateProjectionMatrix()
  expect(camera.filmOffset).toBe(0)
  expect(freeAspect(camera)).toBe(16 / 9)
})
