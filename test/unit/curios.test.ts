import type {CurioShape} from '../../src/lib/gallery/curios/base/Curio.ts'
import type {Curio} from '../../src/lib/gallery/curios/index.ts'
import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {BufferGeometry} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {Box3, DoubleSide, Euler, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import {banquet, banquetSettings, banquetTable, plateWell} from '../../src/lib/gallery/banquet.ts'
import {curios, hatchet, helmet, paintingSet, paletteKnife, pumpkin} from '../../src/lib/gallery/curios/index.ts'
import forge, {forgeSideTable, forgeSideTableCenter, forgeSideTableTurn, forgeTable, forgeTableCenter, forgeTableTurn} from '../../src/lib/gallery/forge.ts'
import {ironTableColliders} from '../../src/lib/gallery/ironTable.ts'
import lodge from '../../src/lib/gallery/lodge.ts'
import {lodgeHatchetHook} from '../../src/lib/gallery/lodgeInterior/layout.ts'
import {plankTableColliders} from '../../src/lib/gallery/plankTable.ts'
import {plateCollision} from '../../src/rooms/banquet/food/plate.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'
import {addArmor, bastionColliders, physicsWorld} from './helpers/bastionWorld.ts'
import {addCurioColliders} from './helpers/curioBody.ts'

await RAPIER.init()
/** the box round the geometry’s positions */
const boundsOf = (geometry: BufferGeometry) => {
  const bounds = new Box3
  bounds.setFromBufferAttribute(geometry.getAttribute('position') as never)
  return bounds
}
/** the volume a surface encloses, measured from the middle of its bounds, positive while it faces out: so is that of one left open where something shuts it, like the palette’s back on the painting set’s lid */
const signedVolume = (geometry: BufferGeometry) => {
  const position = geometry.getAttribute('position')
  const index = geometry.index!
  const middle = boundsOf(geometry).getCenter(new Vector3)
  const [a, b, c] = [new Vector3, new Vector3, new Vector3]
  let volume = 0
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i)).sub(middle)
    b.fromBufferAttribute(position, index.getX(i + 1)).sub(middle)
    c.fromBufferAttribute(position, index.getX(i + 2)).sub(middle)
    volume += a.dot(b.cross(c)) / 6
  }
  return volume
}
const sizeOf = (geometry: BufferGeometry) => boundsOf(geometry).getSize(new Vector3)
/** how far the shape reaches from its middle along its own axes */
const halfOf = (shape: CurioShape): Vec3 => {
  switch (shape.kind) {
    case 'ball': {
      return [shape.radius, shape.radius, shape.radius]
    }
    case 'box': {
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2]
    }
    case 'capsule': {
      return [shape.radius, shape.length / 2 + shape.radius, shape.radius]
    }
    case 'cylinder': {
      return [shape.radius, shape.height / 2, shape.radius]
    }
  }
}
/** the box round the curio’s shapes, in its own frame */
const shapeBoundsOf = (curio: Curio) => {
  const bounds = new Box3
  for (const shape of curio.shapes) {
    const [x, y, z] = halfOf(shape)
    const turn = new Quaternion
    turn.setFromEuler(new Euler(...shape.rotation ?? [0, 0, 0]))
    for (const corner of [[-x, -y, -z], [x, -y, -z], [-x, y, -z], [x, y, -z], [-x, -y, z], [x, -y, z], [-x, y, z], [x, y, z]] as const) {
      const point = new Vector3(...corner)
      bounds.expandByPoint(point.applyQuaternion(turn).add(new Vector3(...shape.position)))
    }
  }
  return bounds
}
describe('the curios', () => {
  test('each is a prop of its own, lying in its room when a game begins', () => {
    expect(curios.map(curio => curio.propId)).toEqual(['prop-pumpkin', 'prop-hatchet', 'prop-helmet', 'prop-painting-set', 'prop-palette-knife', 'prop-bowler-hat'])
    for (const curio of curios) {
      expect(slopGallery.roomAt(curio.position)?.id).toBe(curio.room)
    }
    expect([pumpkin.room, hatchet.room, helmet.room, paintingSet.room, paletteKnife.room]).toEqual(['banquet', 'lodge', 'bastion', 'forge', 'forge'])
    expect(curios.map(curio => curio.type)).toEqual(['dynamic', 'fixed', 'dynamic', 'dynamic', 'dynamic', 'dynamic'])
  })
  for (const curio of curios) {
    test(`the ${curio.id.replaceAll('-', ' ')}’s meshes face out, carry what their materials read and fit its reach, and its body wraps them`, () => {
      const model = curio.createModel()
      try {
        for (const {geometry, material} of model.parts) {
          const position = geometry.getAttribute('position')
          expect(position.array.every(Number.isFinite)).toBe(true)
          expect(signedVolume(geometry)).toBeGreaterThan(0)
          if (material.name === 'Forged steel') {
            expect(geometry.getAttribute('steelMask').count).toBe(position.count)
          }
        }
        const bounds = new Box3
        for (const {geometry} of model.parts) {
          bounds.union(boundsOf(geometry))
        }
        // The camera orbits it from outside.
        expect(bounds.getSize(new Vector3).length() / 2).toBeLessThan(curio.reach)
        // Its body is a few primitives reaching out about as far as its meshes do, standing on what they stand on, and as heavy as it all told.
        const {colliders, shapes} = curio
        expect(shapes.length).toBeGreaterThan(0)
        expect(shapes.length).toBeLessThanOrEqual(4)
        const body = shapeBoundsOf(curio)
        for (const axis of ['x', 'y', 'z'] as const) {
          expect(Math.abs(body.min[axis] - bounds.min[axis])).toBeLessThan(0.03)
          expect(Math.abs(body.max[axis] - bounds.max[axis])).toBeLessThan(0.03)
        }
        expect(body.min.y).toBeCloseTo(bounds.min.y, 3)
        expect(colliders.reduce((sum, {mass}) => sum + mass, 0)).toBeCloseTo(curio.mass, 9)
        expect(colliders.every(({args}) => args.every(value => value > 0))).toBe(true)
      } finally {
        model.dispose()
      }
    })
  }
  test('every curio keeps within 16 384 triangles, its fine relief left to its materials', () => {
    for (const curio of curios) {
      const model = curio.createModel()
      expect(model.parts.reduce((sum, {geometry}) => sum + geometry.index!.count / 3, 0)).toBeLessThanOrEqual(16_384)
      model.dispose()
    }
  })
  test('the pumpkin is a squat one a third of a meter across, its stem rising out of the hollow at its top, and the hatchet’s haft wood and its head steel', () => {
    const model = pumpkin.createModel()
    const [rind, stem] = model.parts.map(({geometry}) => geometry)
    const size = sizeOf(rind)
    expect(size.x).toBeGreaterThan(0.28)
    expect(size.x).toBeLessThan(0.33)
    expect(size.y / size.x).toBeLessThan(0.85)
    stem.computeBoundingBox()
    expect(stem.boundingBox!.max.y).toBeGreaterThan(size.y + 0.02)
    expect(stem.boundingBox!.min.y).toBeLessThan(size.y - 0.02)
    model.dispose()
    const axe = hatchet.createModel()
    expect(axe.parts.map(({material}) => material.name)).toEqual(['Forged steel', ''])
    expect(axe.parts[1].geometry.hasAttribute('woodGrain')).toBe(true)
    expect(sizeOf(axe.parts[0].geometry).y).toBeGreaterThan(0.24)
    axe.dispose()
  })
  test('the painting set is a case two hands wide standing open, its lid leaning back past upright, with its paint on the palette in the lid and everything else in the box', () => {
    const model = paintingSet.createModel()
    try {
      expect(model.parts.map(({name}) => name)).toEqual(['painting-set-wood', 'painting-set-palette', 'painting-set-finish', 'painting-set-metal', 'painting-set-paint'])
      const [wood, board, finish, metal, paint] = model.parts.map(({geometry}) => boundsOf(geometry))
      expect(wood.min.y).toBeCloseTo(0, 6)
      expect(wood.max.x - wood.min.x).toBeGreaterThan(0.3)
      expect(wood.max.x - wood.min.x).toBeLessThan(0.5)
      // The lid stands higher than the box is deep and leans back behind it.
      expect(wood.max.y).toBeGreaterThan(0.3)
      expect(wood.min.z).toBeLessThan(-0.2)
      // The tubes, bottles, brushes and knife lie inside the box’s walls, on its bottom, but for the tipped bottle leaning out over the left wall’s top.
      expect(finish.min.y).toBeGreaterThan(0.0079)
      expect(finish.min.x).toBeLessThan(-0.19)
      expect(finish.min.x).toBeGreaterThan(-0.2)
      expect(finish.max.x).toBeLessThan(0.19)
      expect(Math.max(Math.abs(finish.min.z), finish.max.z)).toBeLessThan(0.13)
      expect(finish.max.y).toBeGreaterThan(0.075)
      expect(finish.max.y).toBeLessThan(0.13)
      expect(metal.min.y).toBeGreaterThan(0)
      // The palette fits inside the open lid’s rim, and its paint sits on it, above the box’s rim and in front of the lid’s back.
      expect(board.max.x - board.min.x).toBeLessThan(0.38)
      expect(board.min.y).toBeGreaterThan(0.075)
      expect(board.max.y).toBeLessThan(wood.max.y)
      expect(paint.min.y).toBeGreaterThan(0.075)
      expect(paint.max.y).toBeLessThan(wood.max.y)
      // The finish and the paint take their colors from their vertices, and the finish shows the bottles’ liquid up to its level.
      const [, , finishPart, , paintPart] = model.parts
      for (const {geometry} of [finishPart, paintPart]) {
        expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count)
      }
      const levels = finishPart.geometry.getAttribute('fillLevel')
      expect(levels.count).toBe(finishPart.geometry.getAttribute('position').count)
      const filled = [...new Set(levels.array)].filter(level => level < 1).toSorted((a, b) => a - b)
      // one level for either bottle: the lying one’s within its depth, the tipped one’s higher
      expect(filled).toHaveLength(2)
      expect(filled[0]).toBeGreaterThan(0.008)
      expect(filled[0]).toBeLessThan(0.035)
      expect(filled[1]).toBeGreaterThan(0.05)
      expect(filled[1]).toBeLessThan(finish.max.y)
      expect(model.parts[0].geometry.hasAttribute('woodGrain')).toBe(true)
      expect(model.parts[1].geometry.hasAttribute('woodGrain')).toBe(true)
    } finally {
      model.dispose()
    }
  })
  test('the palette knife has a grained rosewood handle, a brass ferrule, a flat trowel blade and a mound of paint on it', () => {
    const model = paletteKnife.createModel()
    try {
      expect(model.parts.map(({name}) => name)).toEqual(['palette-knife-wood', 'palette-knife-brass', 'palette-knife-steel', 'palette-knife-paint'])
      const [wood, , steel, paint] = model.parts.map(({geometry}) => boundsOf(geometry))
      expect(wood.min.y).toBeCloseTo(0, 6)
      expect(steel.min.y).toBeCloseTo(0, 6)
      expect(paint.min.y).toBeGreaterThan(0)
      expect(model.parts[0].geometry.hasAttribute('woodGrain')).toBe(true)
      expect(model.parts[3].geometry.getAttribute('color').count).toBe(model.parts[3].geometry.getAttribute('position').count)
    } finally {
      model.dispose()
    }
  })
})
/** Drops the curio where it lies when a game begins into the world, its body as `Curio` builds it, lets it settle for four seconds, and returns where it went, which way its own up then points and whether it has fallen asleep. */
function settle(curio: Curio, world: RAPIER.World) {
  const rotation = new Quaternion
  rotation.setFromEuler(new Euler(...curio.rotation))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...curio.position).setRotation(rotation).setCcdEnabled(true))
  addCurioColliders(RAPIER, world, body, curio)
  for (let step = 0; step < 60 * 4; step++) {
    world.step()
  }
  const {x, y, z} = body.translation()
  const {x: qx, y: qy, z: qz, w} = body.rotation()
  const turn = new Quaternion(qx, qy, qz, w)
  const up = new Vector3(0, 1, 0)
  const facing = new Vector3(0, 0, 1)
  return {
    asleep: body.isSleeping(),
    moved: Math.hypot(x - curio.position[0], z - curio.position[2]),
    y,
    /** its own up, and the axis its hatchet’s head faces along, in the world */
    up: up.applyQuaternion(turn),
    facing: facing.applyQuaternion(turn),
  }
}
/** the Banquet’s floor and table */
function banquetWorld() {
  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  world.timestep = 1 / 60
  world.createCollider(RAPIER.ColliderDesc.cuboid(banquet.size[0] / 2, 0.12, banquet.size[1] / 2).setTranslation(banquet.center[0], -0.12, banquet.center[1]))
  for (const {center: [x, y, z], size: [width, height, depth]} of plankTableColliders(banquetTable, 'banquet-table')) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setTranslation(banquet.center[0] + x, y, banquet.center[1] + z))
  }
  const {x, z, scale} = banquetSettings.pumpkin
  const [positions, indices] = plateCollision()
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] *= scale[0]
    positions[i + 2] *= scale[1]
  }
  world.createCollider(RAPIER.ColliderDesc.trimesh(positions, indices).setTranslation(banquet.center[0] + x, banquetTable.height, banquet.center[1] + z))
  return world
}
describe('where a game begins, each curio comes to rest where it lies', () => {
  test('the pumpkin settles upright in the well of its plate, not on the planks beneath it', () => {
    expect(pumpkin.position[0]).toBe(banquet.center[0] + banquetSettings.pumpkin.x)
    expect(pumpkin.position[2]).toBe(banquet.center[1] + banquetSettings.pumpkin.z)
    const world = banquetWorld()
    try {
      const {asleep, moved, up, y} = settle(pumpkin, world)
      expect(asleep).toBe(true)
      expect(moved).toBeLessThan(0.03)
      expect(Math.abs(y - (banquetTable.height + plateWell.height))).toBeLessThan(0.002)
      expect(up.y).toBeGreaterThan(0.97)
    } finally {
      world.free()
    }
  })
  test('the hatchet hangs head-down by its loop on the Lodge’s right fireplace pillar', () => {
    expect(hatchet.type).toBe('fixed')
    expect(hatchet.rotation).toEqual([Math.PI, 0, 0])
    expect(hatchet.position).toEqual([
      lodge.center[0] + lodgeHatchetHook.position[0] + lodgeHatchetHook.hatchetOffset[0],
      lodge.floorY + lodgeHatchetHook.position[1] + lodgeHatchetHook.hatchetOffset[1],
      lodge.center[1] + lodgeHatchetHook.position[2] + lodgeHatchetHook.hatchetOffset[2],
    ])
    const model = hatchet.createModel()
    try {
      expect(model.parts.map(part => part.name)).toEqual(['hatchet-steel', 'hatchet-haft'])
      const [head] = model.parts
      const headBounds = new Box3
      headBounds.setFromBufferAttribute(head.geometry.getAttribute('position') as never)
      expect(hatchet.position[1] - headBounds.max.y).toBeGreaterThan(lodge.floorY + 0.7)
    } finally {
      model.dispose()
    }
  })
  test('the hatchet spends its triangles where its curves bend, and none on the stretch of its haft within the head’s eye', () => {
    const model = hatchet.createModel()
    const material = new MeshBasicMaterial({side: DoubleSide})
    try {
      const [head, haft] = model.parts.map(({geometry}) => geometry)
      expect(head.index!.count / 3).toBeLessThan(1200)
      expect(haft.index!.count / 3).toBeLessThan(900)
      expect(collapsedTriangles(head) + collapsedTriangles(haft)).toBe(0)
      const positions = haft.getAttribute('position')
      // the heights of the haft’s rows, from its top down, its caps’ middles left out
      const heights = [...new Set(Array.from({length: positions.count - 2}, (_, point) => Math.round(positions.getY(point) * 1e5) / 1e5))].toSorted((a, b) => b - a)
      const gaps = heights.slice(1).map((height, row) => heights[row] - height)
      // One band spans the eye, far longer than any other, and its rows lie closest round the flared butt.
      const widest = gaps.indexOf(Math.max(...gaps))
      expect(gaps[widest]).toBeGreaterThan(0.1)
      expect(gaps.toSorted((a, b) => b - a)[1]).toBeLessThan(gaps[widest] / 2)
      expect(gaps.indexOf(Math.min(...gaps))).toBeGreaterThan(widest)
      expect(heights.at(-1)! + Math.min(...gaps)).toBeLessThan(0.1)
      // All round that band, the head’s cheeks stand on either side of the haft.
      const cheeks = new Mesh(head, material)
      const around = Math.trunc(positions.count / heights.length)
      const [upper, lower] = [widest, widest + 1].map(row => Array.from({length: around}, (_, column) => new Vector3(positions.getX(row * around + column), positions.getY(row * around + column), positions.getZ(row * around + column))))
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        for (const [column, from] of upper.entries()) {
          const point = from.clone().lerp(lower[column], share)
          for (const side of [-1, 1]) {
            const ray = new Raycaster(point, new Vector3(0, 0, side), 0, 0.06)
            expect(ray.intersectObject(cheeks).length).toBeGreaterThan(0)
          }
        }
      }
    } finally {
      material.dispose()
      model.dispose()
    }
  })
  test('the painting set has no triangle without area, and its palette no back on the lid’s panel', () => {
    const model = paintingSet.createModel()
    try {
      for (const {geometry} of model.parts) {
        expect(collapsedTriangles(geometry)).toBe(0)
      }
      const board = model.parts[1].geometry
      const positions = board.getAttribute('position')
      const index = board.index!
      const faces = Array.from({length: index.count / 3}, (_, triangle) => {
        const [a, b, c] = [0, 1, 2].map(corner => new Vector3(positions.getX(index.getX(triangle * 3 + corner)), positions.getY(index.getX(triangle * 3 + corner)), positions.getZ(index.getX(triangle * 3 + corner))))
        return b.sub(a).cross(c.sub(a)).multiplyScalar(0.5)
      })
      // The board’s face is its largest flat: all of it faces one way, out of the lid toward the box’s front, and nothing the other way.
      const facing = faces.reduce((sum, face) => sum.add(face), new Vector3).normalize()
      expect(facing.z).toBeGreaterThan(0.9)
      const areas = {
        front: 0,
        back: 0,
      }
      for (const face of faces) {
        const along = face.dot(facing) / face.length()
        if (Math.abs(along) > 0.999) {
          areas[along > 0 ? 'front' : 'back'] += face.length()
        }
      }
      expect(areas.front).toBeGreaterThan(0.04)
      expect(areas.back).toBe(0)
    } finally {
      model.dispose()
    }
  })
  test('the painting set stands open on the Forge’s painter’s table', () => {
    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    })
    world.timestep = 1 / 60
    try {
      const [tableX, tableZ] = forgeTableCenter
      world.createCollider(RAPIER.ColliderDesc.cuboid(forge.size[0] / 2, 0.12, forge.size[1] / 2).setTranslation(forge.center[0], -0.12, forge.center[1]))
      // The table stands turned, as the room places it, on a body of its own.
      const turn = new Quaternion
      turn.setFromAxisAngle(new Vector3(0, 1, 0), forgeTableTurn)
      const table = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(tableX, 0, tableZ).setRotation(turn))
      for (const {center: [x, y, z], size: [width, height, depth]} of ironTableColliders(forgeTable, 'forge-table')) {
        world.createCollider(RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setTranslation(x, y, z), table)
      }
      const {asleep, facing, moved, up, y} = settle(paintingSet, world)
      expect(asleep).toBe(true)
      expect(moved).toBeLessThan(0.03)
      expect(y).toBeGreaterThan(forgeTable.height - 0.01)
      expect(y).toBeLessThan(forgeTable.height + 0.01)
      expect(up.y).toBeGreaterThan(0.99)
      // Its front looks out into the room, away from the wall behind the table.
      expect(facing.x).toBeGreaterThan(0.9)
    } finally {
      world.free()
    }
  })
  test('the palette knife lies flat on the Forge’s side table', () => {
    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    })
    world.timestep = 1 / 60
    try {
      const [tableX, tableZ] = forgeSideTableCenter
      world.createCollider(RAPIER.ColliderDesc.cuboid(forge.size[0] / 2, 0.12, forge.size[1] / 2).setTranslation(forge.center[0], -0.12, forge.center[1]))
      const turn = new Quaternion
      turn.setFromAxisAngle(new Vector3(0, 1, 0), forgeSideTableTurn)
      const table = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(tableX, 0, tableZ).setRotation(turn))
      for (const {center: [x, y, z], size: [width, height, depth]} of ironTableColliders(forgeSideTable, 'forge-side-table')) {
        world.createCollider(RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setTranslation(x, y, z), table)
      }
      const {asleep, moved, up, y} = settle(paletteKnife, world)
      expect(asleep).toBe(true)
      expect(moved).toBeLessThan(0.02)
      expect(y).toBeGreaterThan(forgeSideTable.height - 0.005)
      expect(y).toBeLessThan(forgeSideTable.height + 0.005)
      expect(up.y).toBeGreaterThan(0.99)
    } finally {
      world.free()
    }
  })
  test('the helmet stands on its gorget on the shoulders of the suit of armor at the end of the Bastion’s blind branch beside the Lodge', () => {
    const world = physicsWorld(bastionColliders())
    addArmor(world)
    try {
      const {asleep, moved, up, y} = settle(helmet, world)
      expect(asleep).toBe(true)
      expect(moved).toBeLessThan(0.03)
      expect(Math.abs(y - helmet.position[1])).toBeLessThan(0.01)
      expect(up.y).toBeGreaterThan(0.99)
    } finally {
      world.free()
    }
  }, 30_000)
})
