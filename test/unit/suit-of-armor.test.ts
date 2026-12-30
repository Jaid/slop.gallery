import type {BufferGeometry} from 'three/webgpu'

import {afterAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import EgoMotor from 'ego-player/motor'
import {clamp, radiansToDegrees} from 'math'
import {Box3, Quaternion, Vector3} from 'three/webgpu'

import {baseboardCapFront, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {harness, milan} from '../../src/lib/gallery/armor/index.ts'
import {lodgeSpurWidth, lodgeSpurWindow, lodgeSpurX} from '../../src/lib/gallery/bastion.ts'
import {lodgeSpur, lodgeSpurArmor, lodgeSpurEnd} from '../../src/lib/gallery/bastionNetwork.ts'
import {gorgetBorderReach, helmetHeight} from '../../src/lib/gallery/curios/helmet/Helmet.ts'
import {helmet} from '../../src/lib/gallery/curios/index.ts'
import {suitOfArmor, suitOfArmorBoxes, suitOfArmorShoulders} from '../../src/lib/gallery/suitOfArmor.ts'
import {addArmor, bastionColliders, physicsWorld} from './helpers/bastionWorld.ts'
import {addCurioColliders} from './helpers/curioBody.ts'

await RAPIER.init()
const {collar} = suitOfArmor
const steel = harness(milan, gorgetBorderReach)
const helmetModel = helmet.createModel()
const colliders = bastionColliders()
afterAll(() => {
  steel.dispose()
  helmetModel.dispose()
})
const boundsOf = (geometry: BufferGeometry) => {
  const bounds = new Box3
  return bounds.setFromBufferAttribute(geometry.getAttribute('position') as never)
}
describe('the suit of armor', () => {
  test('it stands up to its collar on the floor, and with the helmet on it, 2 m', () => {
    const bounds = boundsOf(steel)
    expect(bounds.min.y).toBeCloseTo(0, 3)
    expect(bounds.min.y).toBeGreaterThanOrEqual(-1e-6)
    // Only its collar’s lip, inside the helmet’s gorget, and the crowns of its pauldrons rise over the collar, and only a little.
    expect(bounds.max.y).toBeLessThan(collar + 0.035)
    const size = bounds.getSize(new Vector3)
    expect(size.x).toBeGreaterThan(0.6)
    expect(size.x).toBeLessThan(0.8)
    // Its sabatons point ahead, its toes further out than anything behind it.
    expect(bounds.max.z).toBeGreaterThan(-bounds.min.z)
    const helmetBounds = boundsOf(helmetModel.parts[0].geometry)
    expect(helmetBounds.min.y).toBeCloseTo(0, 6)
    expect(helmetBounds.max.y).toBeCloseTo(helmetHeight, 3)
    expect(helmet.position[1] - lodgeSpurArmor[1] + helmetBounds.max.y).toBeCloseTo(2, 2)
  })
  test('its body’s boxes wrap its steel, none over the collar, where the surface across its shoulders lies level for the helmet', () => {
    const reach = new Box3
    for (const {from, to} of suitOfArmorBoxes) {
      reach.expandByPoint(new Vector3(...from)).expandByPoint(new Vector3(...to))
    }
    expect(reach.max.y).toBeLessThan(collar)
    expect(reach.min.y).toBeCloseTo(0, 6)
    expect(suitOfArmorBoxes.reduce((sum, {mass}) => sum + mass, 0)).toBe(suitOfArmor.mass)
    const [vertices] = suitOfArmorShoulders()
    for (let index = 1; index < vertices.length; index += 3) {
      expect(vertices[index]).toBeCloseTo(collar, 6)
    }
    // the helmet’s gorget, a third of a meter across, rests on it
    expect(Math.max(...vertices.filter((_, index) => index % 3 === 0))).toBeGreaterThan(gorgetBorderReach(90))
    const bounds = boundsOf(steel)
    expect(reach.min.x - bounds.min.x).toBeLessThan(0.01)
    expect(bounds.max.x - reach.max.x).toBeLessThan(0.01)
    expect(reach.min.z - bounds.min.z).toBeLessThan(0.01)
    // The point of its breast reaches furthest ahead and everything under it stays behind its chest, but for its toes, which are lower than the round end of a player’s capsule, so a player walking into it pushes its chest.
    const chest = suitOfArmorBoxes.find(({name}) => name === 'chest')!
    expect(reach.max.z).toBe(suitOfArmorBoxes.find(({name}) => name === 'breast')!.to[2])
    for (const {name, to} of suitOfArmorBoxes) {
      if (name === 'chest' || name === 'breast') {
        continue
      }
      if (name.endsWith('-toe')) {
        expect(to[1]).toBeLessThan(0.05)
        continue
      }
      expect(to[2]).toBeLessThan(chest.to[2] - 0.02)
    }
    expect(bounds.max.z - reach.max.z).toBeLessThan(0.01)
  })
  test('it stands on the level floor near the end of the Bastion’s blind branch beside the Lodge, as far from the closing wall’s baseboard as from the side walls’, clear of its walls, looking back down it', () => {
    const [x, y, z] = lodgeSpurArmor
    const bounds = boundsOf(steel).translate(new Vector3(x, y, z))
    const margins = [bounds.min.x - (lodgeSpurX - lodgeSpurWidth / 2 + baseboardCapFront), lodgeSpurX + lodgeSpurWidth / 2 - baseboardCapFront - bounds.max.x, bounds.min.z - (lodgeSpurEnd.center[2] + baseboardCapFront)]
    for (const margin of margins) {
      expect(Math.abs(margin - margins[0])).toBeLessThan(0.02)
    }
    for (const [px, pz] of [[bounds.min.x, bounds.min.z], [bounds.max.x, bounds.min.z], [bounds.min.x, bounds.max.z], [bounds.max.x, bounds.max.z]]) {
      expect(lodgeSpur.floorAt(px, pz)).toBeCloseTo(y, 6)
    }
    const inner = lodgeSpurWidth / 2 - wallFace
    expect(bounds.min.x).toBeGreaterThan(lodgeSpurX - inner + 0.5)
    expect(bounds.max.x).toBeLessThan(lodgeSpurX + inner - 0.5)
    const endFace = lodgeSpurEnd.center[2] + wallFace
    expect(bounds.min.z - endFace).toBeGreaterThan(0.3)
    // The barred window behind it is wider than its shoulders, opens under them and reaches well over the helmet.
    const helmetTop = collar + helmetHeight
    expect(lodgeSpurWindow.width).toBeGreaterThan(bounds.max.x - bounds.min.x + 0.3)
    expect(lodgeSpurWindow.bottom).toBeLessThan(collar - 0.3)
    expect(lodgeSpurWindow.height - lodgeSpurWindow.rise).toBeGreaterThan(helmetTop + 0.2)
    expect(helmet.position).toEqual([x, y + collar + 0.001, z])
    expect(helmet.rotation).toEqual([0, 0, 0])
  })
})
/** The suit of armor and the helmet on its shoulders in the Bastion, as the game builds them, nothing but its grip on the steel keeping the helmet on. */
function scene() {
  const world = physicsWorld(colliders)
  const body = addArmor(world)
  const head = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...helmet.position).setCcdEnabled(true))
  addCurioColliders(RAPIER, world, head, helmet)
  /** which way `of` turns its own up */
  const upOf = (of: RAPIER.RigidBody) => {
    const {w, x, y, z} = of.rotation()
    const up = new Vector3(0, 1, 0)
    return up.applyQuaternion(new Quaternion(x, y, z, w))
  }
  /** Pushes its chest, wherever it lies, with `force` newtons along the level `angle` round y for a quarter second, then steps the world for `seconds`. */
  const knock = (angle: number, force: number, seconds: number) => {
    for (let step = 0; step < 15; step++) {
      const up = upOf(body)
      const at = body.translation()
      body.applyImpulseAtPoint({
        x: Math.sin(angle) * force / 60,
        y: 0,
        z: Math.cos(angle) * force / 60,
      }, {
        x: at.x + up.x * 1.35,
        y: at.y + up.y * 1.35,
        z: at.z + up.z * 1.35,
      }, true)
      world.step()
    }
    for (let step = 0; step < seconds * 60; step++) {
      world.step()
    }
  }
  /** Steps the world for `seconds`, pushing the suit’s chest with `force`, in newtons, for a quarter second from the half second on. */
  const run = (seconds: number, force?: readonly [x: number, z: number]) => {
    for (let step = 0; step < seconds * 60; step++) {
      if (force && step >= 30 && step < 45) {
        const {x, y, z} = body.translation()
        body.applyImpulseAtPoint({
          x: force[0] / 60,
          y: 0,
          z: force[1] / 60,
        }, {
          x,
          y: y + 1.35,
          z,
        }, true)
      }
      world.step()
    }
  }
  /** how far it leans from upright, in degrees */
  const lean = () => radiansToDegrees(Math.acos(clamp(upOf(body).y, -1, 1)))
  /** where the helmet lies in the suit’s frame */
  const headInFrame = () => {
    const at = body.translation()
    const {x, y, z} = head.translation()
    const {w, x: qx, y: qy, z: qz} = body.rotation()
    const offset = new Vector3(x - at.x, y - at.y, z - at.z)
    const turn = new Quaternion(qx, qy, qz, w)
    return offset.applyQuaternion(turn.invert())
  }
  /** whether the helmet still sits in its cradle, upright on its shoulders */
  const seated = () => {
    const {x, y, z} = headInFrame()
    return Math.abs(y - collar) < 0.05 && Math.hypot(x, z) < 0.1 && upOf(head).angleTo(upOf(body)) < 0.3
  }
  return {
    body,
    head,
    headInFrame,
    knock,
    lean,
    run,
    seated,
    world,
  }
}
describe('pushed, the suit of armor tips over, and the helmet holds on by nothing but its grip', () => {
  test('left alone, it stands still with the helmet on its shoulders and falls asleep', () => {
    const {body, head, headInFrame, lean, run, world} = scene()
    try {
      run(3)
      expect(body.isSleeping()).toBe(true)
      expect(head.isSleeping()).toBe(true)
      expect(lean()).toBeLessThan(0.5)
      expect(headInFrame().distanceTo(new Vector3(0, collar, 0))).toBeLessThan(0.005)
      const {x, y, z} = body.translation()
      expect(Math.hypot(x - lodgeSpurArmor[0], z - lodgeSpurArmor[2])).toBeLessThan(0.005)
      expect(y).toBeCloseTo(lodgeSpurArmor[1], 2)
    } finally {
      world.free()
    }
  })
  test('rocked by a nudge from any side, it comes to rest, nearly always upright again with its helmet on, else against the wall behind it or on the floor', () => {
    let tipped = 0
    for (const force of [40, 60]) {
      for (let index = 0; index < 12; index++) {
        const angle = index * Math.PI / 6
        const {body, headInFrame, lean, run, seated, world} = scene()
        try {
          run(12, [Math.sin(angle) * force, Math.cos(angle) * force])
          expect(body.isSleeping()).toBe(true)
          if (lean() > 0.5) {
            tipped++
            continue
          }
          expect(seated()).toBe(true)
          const {x, z} = headInFrame()
          expect(Math.hypot(x, z)).toBeLessThan(0.02)
        } finally {
          world.free()
        }
      }
    }
    expect(tipped).toBeLessThan(4)
  }, 30_000)
  test('fallen, its feet neither sink into the floor nor float far over it', () => {
    const position = steel.getAttribute('position')
    const feet = Array.from({length: position.count}, (_, index) => new Vector3(position.getX(index), position.getY(index), position.getZ(index))).filter(({y}) => y < 0.11)
    for (let index = 0; index < 12; index++) {
      const angle = index * Math.PI / 6
      const {body, run, world} = scene()
      try {
        run(15, [Math.sin(angle) * 200, Math.cos(angle) * 200])
        const {w, x, y, z} = body.rotation()
        const turn = new Quaternion(x, y, z, w)
        const point = new Vector3
        const lowest = Math.min(...feet.map(foot => point.copy(foot).applyQuaternion(turn).y)) + body.translation().y - lodgeSpurArmor[1]
        expect(lowest).toBeGreaterThan(-0.005)
        expect(lowest).toBeLessThan(0.02)
      } finally {
        world.free()
      }
    }
  }, 30_000)
  test('pushed over in any direction, it falls, against a wall or onto the floor, and the helmet comes off or rides the fall out', () => {
    let rolling = 0
    const outcomes = Array.from({length: 12}, (_, index) => {
      const angle = index * Math.PI / 6
      const {body, head, lean, run, seated, world} = scene()
      try {
        run(15, [Math.sin(angle) * 200, Math.cos(angle) * 200])
        expect(lean()).toBeGreaterThan(20)
        expect(body.isSleeping()).toBe(true)
        // Now and then, a helmet that came off rolls about for longer.
        rolling += Number(!head.isSleeping())
        return seated()
      } finally {
        world.free()
      }
    })
    expect(rolling).toBeLessThan(3)
    expect(outcomes).toContain(true)
    expect(outcomes).toContain(false)
  }, 30_000)
  test('knock after knock, it loses its head sooner or later, sometimes at the first, sometimes only after several', () => {
    let seed = 7
    const random = () => {
      seed = seed * 16_807 % 2_147_483_647
      return seed / 2_147_483_647
    }
    const knocks = Array.from({length: 16}, () => {
      const {knock, run, seated, world} = scene()
      try {
        run(1)
        let count = 0
        while (seated() && count < 12) {
          count++
          knock(random() * Math.PI * 2, 150 + random() * 350, 4)
        }
        expect(seated()).toBe(false)
        return count
      } finally {
        world.free()
      }
    })
    expect(knocks).toContain(1)
    expect(Math.max(...knocks)).toBeGreaterThan(2)
  }, 60_000)
  test('a player walking into it from down the branch knocks it over', () => {
    const {body, head, lean, run, world} = scene()
    const player = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(lodgeSpurArmor[0], lodgeSpurArmor[1] + 0.04, lodgeSpurArmor[2] + 1.6))
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.3).setTranslation(0, 0.85, 0), player)
    const motor = new EgoMotor(RAPIER, world, player, collider)
    try {
      const facing = new Quaternion
      for (let step = 0; step < 60; step++) {
        motor.step(world.timestep, {forward: true}, facing)
        world.step()
      }
      motor.dispose()
      world.removeRigidBody(player)
      run(12)
      expect(lean()).toBeGreaterThan(20)
      expect(body.isSleeping()).toBe(true)
      expect(head.isSleeping()).toBe(true)
    } finally {
      world.free()
    }
  })
})
