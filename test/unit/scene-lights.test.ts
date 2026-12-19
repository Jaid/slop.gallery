import type {Light} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {DirectionalLight, Group, Mesh, PointLight, Scene, SpotLight} from 'three/webgpu'

import {sceneLights, shownIn} from '../../src/lib/rendering/sceneLights.ts'

const traversed = (root: Scene) => {
  const lights: Array<Light> = []
  root.traverse(object => {
    if ((object as Light).isLight) {
      lights.push(object as Light)
    }
  })
  return lights
}
test('the lights of a scene in traverse order, hidden ones too, kept until an object joins or leaves a parent', () => {
  const scene = new Scene
  const sun = new DirectionalLight
  const room = new Group
  const lamp = new PointLight
  lamp.visible = false
  room.add(new Mesh, lamp)
  scene.add(sun, room)
  expect(sceneLights(scene)).toEqual([sun, lamp])
  const kept = sceneLights(scene)
  expect(sceneLights(scene)).toBe(kept)
  // A subtree holding a light joins below the scene, its light added to it before.
  const fixture = new Group
  const spot = new SpotLight
  fixture.add(spot)
  expect(sceneLights(scene)).not.toBe(kept)
  room.add(fixture)
  expect(sceneLights(scene)).toEqual(traversed(scene))
  expect(sceneLights(scene)).toContain(spot)
  // attach moves it while keeping its world transform.
  scene.attach(fixture)
  expect(sceneLights(scene)).toEqual(traversed(scene))
  fixture.removeFromParent()
  expect(sceneLights(scene)).toEqual([sun, lamp])
  room.clear()
  expect(sceneLights(scene)).toEqual([sun])
})
test('a light is shown where it and everything above it up to the root are visible', () => {
  const scene = new Scene
  const room = new Group
  const lamp = new PointLight
  room.add(lamp)
  scene.add(room)
  expect(shownIn(lamp, scene)).toBe(true)
  room.visible = false
  expect(shownIn(lamp, scene)).toBe(false)
  room.visible = true
  scene.visible = false
  expect(shownIn(lamp, scene)).toBe(false)
  scene.visible = true
  expect(shownIn(lamp, room)).toBe(true)
  expect(shownIn(new PointLight, scene)).toBe(false)
})
