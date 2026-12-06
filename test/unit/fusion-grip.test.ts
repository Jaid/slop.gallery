import type {Grip} from '../../src/lib/gallery/fusion/grip.ts'

import {describe, expect, test} from 'bun:test'

import {Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial, Plane, Vector3} from 'three/webgpu'

import {frameBack} from '../../src/frames/base/PortraitFrame.ts'
import {portraitFrame} from '../../src/frames/index.ts'
import {gripMiddle, gripOf, meshGripVolume, portraitGripVolume} from '../../src/lib/gallery/fusion/grip.ts'
import OrbitTrail from '../../src/lib/gallery/fusion/OrbitTrail.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'

const portal = new Vector3(4, 2, 1.57)
const blank = (volume: Grip['volume']): Grip => ({
  entry: new Plane,
  knot: new Vector3,
  toLocal: new Matrix4,
  unit: 1,
  volume,
})
/** where the point lies in the space of what the grip holds */
const local = (grip: Grip, point: Vector3) => point.clone().applyMatrix4(grip.toLocal)
describe('tether grip', () => {
  test('knots a work between its backing board and its recessed image, entering it from whichever face looks toward the portal, even at a glance', () => {
    const frame = portraitFrame('classic')
    const volume = portraitGripVolume(0.9, 0.7, frame)
    const work = new Group
    work.position.set(2.67, 2.04, 1.54)
    work.scale.setScalar(0.44)
    const grip = blank(volume)
    const faces = new Set<number>
    // Every way it turns while it whirls, its image toward the portal, away from it and edge on.
    for (let yaw = 0; yaw < Math.PI * 2; yaw += 0.05) {
      work.rotation.set(0.1, yaw, 0.05)
      expect(gripOf(work, volume, portal, grip)).toBe(grip)
      const knot = local(grip, grip.knot)
      expect(knot.z).toBeGreaterThan(frameBack)
      expect(knot.z).toBeLessThan(frame.imageDepth)
      // The work’s own middle lies in front of its image, which the knot never does.
      expect(frame.imageDepth).toBeLessThan(0)
      // The face it enters through faces the portal.
      expect(grip.entry.distanceToPoint(local(grip, portal))).toBeGreaterThan(0)
      faces.add(grip.entry.normal.z)
      expect(grip.unit).toBeCloseTo(0.44, 9)
    }
    // through the backing board, through the image and through the sides at a glance
    expect(faces).toEqual(new Set([-1, 1, 0]))
  })
  test('knots an orb in its middle, entering it on the portal’s side', () => {
    const orb = new Group
    orb.add(new Mesh(new IcosahedronGeometry(0.14, 18), new MeshBasicMaterial))
    orb.position.set(5.3, 1.99, 1.59)
    orb.rotation.set(0.7, 0.4, 0.2)
    const volume = meshGripVolume(orb)
    expect(volume.sphere?.radius).toBeCloseTo(0.14, 6)
    const grip = blank(volume)
    expect(gripOf(orb, volume, portal, grip)).toBe(grip)
    expect(grip.knot.distanceTo(orb.position)).toBeLessThan(1e-9)
    const toward = portal.clone().sub(orb.position).normalize()
    // tangent to the orb where the line from the portal meets it
    expect(grip.entry.distanceToPoint(local(grip, orb.position))).toBeCloseTo(-0.14, 6)
    expect(grip.entry.distanceToPoint(local(grip, orb.position.clone().addScaledVector(toward, 0.14)))).toBeCloseTo(0, 6)
  })
  test('grips nothing that draws nothing', () => {
    const empty = new Group
    const volume = meshGripVolume(empty)
    expect(gripOf(empty, volume, portal, blank(volume))).toBeUndefined()
  })
})
describe('trail head', () => {
  test('streams out of a work’s inside, between its backing board and its recessed image, however it turns', () => {
    const frame = portraitFrame('classic')
    const volume = portraitGripVolume(0.9, 0.7, frame)
    const work = new Group
    work.position.set(2.67, 2.04, 1.54)
    work.scale.setScalar(0.44)
    const toLocal = new Matrix4
    for (let yaw = 0; yaw < Math.PI * 2; yaw += 0.3) {
      work.rotation.set(0.1, yaw, 0.05)
      const head = gripMiddle(work, volume, new Vector3)
      const inside = head.applyMatrix4(toLocal.copy(work.matrixWorld).invert())
      expect(inside.z).toBeGreaterThan(frameBack)
      expect(inside.z).toBeLessThan(frame.imageDepth)
      expect(inside.x).toBeCloseTo(0, 9)
      expect(inside.y).toBeCloseTo(0, 9)
    }
  })
  test('lies exactly where it was laid, even off the orbit’s height, and lets go of that as the ring of silk falls in', () => {
    const portalAt = portalFrame({
      position: [2.67, 2.04, 0],
      rotation: 0,
    }, {
      floor: 0,
      room: 6,
      sides: [3, 3],
    })
    const trail = new OrbitTrail(0)
    const head = new Vector3(3.4, 2.31, 1.62)
    /** where its head lies by its uniforms, as its vertex shader lays it out at its head */
    const laid = () => {
      const {across, along, angle, center, lift, normal, reach, tangent, tilt} = trail.uniforms
      return center.value.clone()
        .addScaledVector(tangent.value, along.value * Math.cos(angle.value) * reach.value)
        .addScaledVector(normal.value, across.value * Math.sin(angle.value) * reach.value)
        .add(new Vector3(0, -tilt.value * Math.sin(angle.value) * reach.value + lift.value, 0))
    }
    trail.follow(portalAt, head, 1)
    expect(laid().distanceTo(head)).toBeLessThan(1e-9)
    trail.follow(portalAt, head, 0)
    expect(laid().distanceTo(new Vector3(...portalAt.center))).toBeLessThan(1e-9)
    trail.dispose()
  })
})
