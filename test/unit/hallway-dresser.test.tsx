import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {Group} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {defaultEgoOptions} from 'ego-player'
import {createRef} from 'react'
import {Box3, Mesh, Raycaster, Vector3} from 'three/webgpu'

import {baseboardBandFront, baseboardCapFront, baseboardCapHeight, defaultBaseboardHeight, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {bowler, paintingSet} from '../../src/lib/gallery/curios/index.ts'
import {hallwayFloors} from '../../src/lib/gallery/hallway.ts'
import {resistRolling} from '../../src/lib/physics/rollingResistance.ts'
import {orbMass, orbRadius} from '../../src/orbs/index.ts'
import Dresser from '../../src/rooms/hallway/components/Dresser/index.tsx'
import {collapsedTriangles} from './fixtures/geometry.ts'
import {addCurioColliders} from './helpers/curioBody.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const {center: [cx, cz], floorY, size: [width, depth]} = hallwayFloors.alcove
const wall = cz + depth / 2
const down = new Vector3(0, -1, 0)
// The handles can reach out farther than the top.
function topFront(root: Group) {
  const ray = new Raycaster
  const bounds = new Box3
  const y = bounds.setFromObject(root, true).max.y
  ray.set(new Vector3(cx, y - 0.008, cz), new Vector3(0, 0, 1))
  return ray.intersectObject(root)[0].point.z
}
describe('the Hallway’s chest of drawers', () => {
  test('stands on the floor, clears the baseboard and has a solid, level top with a raised edge', async () => {
    const ref = createRef<Group>()
    await using scene = await mountPhysics(<group ref={ref}><Dresser /></group>)
    const {world, rapier} = scene.physics
    world.step()
    const root = ref.current!
    root.updateMatrixWorld(true)
    const bounds = new Box3
    const {min, max} = bounds.setFromObject(root, true)
    expect(min.y).toBeCloseTo(floorY, 6)
    expect(max.y - floorY).toBeLessThan(0.95)
    expect(min.x + max.x).toBeCloseTo(2 * cx, 5)
    expect(max.x - cx).toBeLessThan(width / 2 - baseboardCapFront)
    expect(max.z).toBeLessThan(wall - wallFace)
    // No slot behind it is wide enough for a player or even an orb.
    expect(wall - wallFace - max.z).toBeLessThan(Math.min(defaultEgoOptions.radius, orbRadius))
    const {height, radius} = defaultEgoOptions
    const player = new rapier.Capsule(height / 2 - radius, radius)
    const upright = rapier.RotationOps.identity()
    // Even at the plaster, the shoulders can’t slip behind either end.
    for (let x = min.x; x < max.x; x += 0.1) {
      expect(world.intersectionWithShape({
        x,
        y: floorY + height / 2,
        z: wall - wallFace - radius,
      }, upright, player)).not.toBeNull()
    }
    expect(world.intersectionWithShape({
      x: cx,
      y: floorY + height / 2,
      z: min.z - radius - 0.01,
    }, upright, player)).toBeNull()
    const point = new Vector3
    root.traverse(object => {
      if (!(object instanceof Mesh)) {
        return
      }
      const {geometry} = object as Mesh
      expect(collapsedTriangles(geometry)).toBe(0)
      const positions = geometry.getAttribute('position')
      let gap = Infinity
      for (let j = 0; j < positions.count; j++) {
        point.fromBufferAttribute(positions, j).applyMatrix4(object.matrixWorld)
        const h = point.y - floorY
        if (h <= defaultBaseboardHeight) {
          gap = Math.min(gap, wall - point.z - (h >= defaultBaseboardHeight - baseboardCapHeight ? baseboardCapFront : baseboardBandFront))
        }
      }
      expect(gap).toBeGreaterThan(0)
    })
    const probe = (x: number, z: number) => {
      const from = new Vector3(x, floorY + 1.5, z)
      const ray = new Raycaster(from, down, 0, 0.8)
      const visual = ray.intersectObject(root).at(0)
      const contact = world.castRay(new rapier.Ray(from, down), 0.8, true)
      if (visual) {
        expect(contact?.timeOfImpact).toBeCloseTo(visual.distance, 4)
        return visual.point.y
      }
      expect(contact).toBeNull()
    }
    const level = probe(cx, wall - 0.58)!
    expect(level - floorY).toBeGreaterThan(0.75)
    for (let x = -0.75; x <= 0.75; x += 0.074) {
      for (let z = 0.25; z < 0.864; z += 0.067) {
        expect(probe(cx + x, wall - z)).toBeCloseTo(level, 5)
      }
    }
    // Probe just off the tessellation seams, across the corners and out onto the floor.
    for (let x = min.x - 0.0193; x < max.x + 0.02; x += 0.083) {
      for (let z = min.z - 0.0037; z < max.z; z += 0.069) {
        probe(x, z)
      }
    }
    expect(probe(cx, topFront(root) + 0.01)).toBeGreaterThan(level + 0.01)
  })
  test('three orbs, the bowler and the open painting set land and sleep together, without creeping or sinking', async () => {
    const ref = createRef<Group>()
    await using scene = await mountPhysics(<group ref={ref}><Dresser /></group>)
    const {world, rapier} = scene.physics
    const root = ref.current!
    root.updateMatrixWorld(true)
    const front = topFront(root)
    const cast = new Raycaster(new Vector3(cx, floorY + 1.5, wall - 0.58), down)
    const y = cast.intersectObject(root)[0].point.y
    const drop = ([x, height, z]: Vec3) => world.createRigidBody(rapier.RigidBodyDesc.dynamic().setCcdEnabled(true).setTranslation(cx + x, y + height, wall - z))
    const orbs = [[-0.776, 0.37, 0.46], [0, 0.002, 0.565], [0.77, 0.53, 0.634]].map(([x, height, z]) => {
      const body = drop([x, orbRadius + height, z])
      world.createCollider(rapier.ColliderDesc.ball(orbRadius).setMass(orbMass).setFriction(0.8).setRestitution(0.32), body)
      return body
    })
    const hat = drop([-0.37, 0.23, 0.63])
    addCurioColliders(rapier, world, hat, bowler)
    const box = drop([0.36, 0.15, 0.5])
    addCurioColliders(rapier, world, box, paintingSet)
    const items = [...orbs, hat, box]
    const start = items.map(body => body.translation())
    const settle = () => {
      for (let step = 0; step < 360; step++) {
        world.step()
        for (const body of orbs) {
          resistRolling(world, body, world.timestep)
        }
      }
    }
    settle()
    for (const [j, body] of items.entries()) {
      expect(body.isSleeping()).toBe(true)
      const end = body.translation()
      expect(Math.hypot(end.x - start[j].x, end.z - start[j].z)).toBeLessThan(0.008)
      expect(Math.abs(end.y - y - (orbs.includes(body) ? orbRadius : 0))).toBeLessThan(0.001)
    }
    // A rolling start that would take it over the edge on a bare board, even with rolling resistance.
    const ball = orbs[1]
    ball.setTranslation({
      x: cx,
      y: y + orbRadius + 0.001,
      z: front + 0.15,
    }, true)
    ball.setLinvel({
      x: 0,
      y: 0,
      z: -0.59,
    }, true)
    ball.setAngvel({
      x: -0.59 / orbRadius,
      y: 0,
      z: 0,
    }, true)
    settle()
    expect(ball.isSleeping()).toBe(true)
    expect(ball.translation().z).toBeGreaterThan(front)
    expect(ball.translation().z).toBeLessThan(front + 0.14)
    expect(ball.translation().y).toBeCloseTo(y + orbRadius, 3)
  })
  test('the bowler lands on the top and stays there from whatever height it is dropped', async () => {
    const ref = createRef<Group>()
    await using scene = await mountPhysics(<group ref={ref}><Dresser /></group>)
    const {world, rapier} = scene.physics
    ref.current!.updateMatrixWorld(true)
    const cast = new Raycaster(new Vector3(cx, floorY + 1.5, wall - 0.58), down)
    const y = cast.intersectObject(ref.current!)[0].point.y
    const low: Array<string> = []
    for (let i = 0; i < 48; i++) {
      const [x, height, z] = [-0.45 + 0.9 * (i * 0.618 % 1), 0.03 + 0.01 * i, 0.5 + 0.16 * (i * 0.414 % 1)]
      const hat = world.createRigidBody(rapier.RigidBodyDesc.dynamic().setCcdEnabled(true).setTranslation(cx + x, y + height, wall - z))
      addCurioColliders(rapier, world, hat, bowler)
      for (let step = 0; step < 300; step++) {
        world.step()
      }
      const at = hat.translation()
      // It may lean on the raised edge or tilt a little, but neither sinks in nor falls off.
      if (at.y - y < -0.004 || at.y - y > 0.03) {
        low.push(`${height.toFixed(2)} m: ${((at.y - y) * 1000).toFixed(1)} mm`)
      }
      world.removeRigidBody(hat)
    }
    expect(low).toEqual([])
  })
})
