import {afterAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {radiansToDegrees} from 'math'
import {Object3D, Quaternion, Vector3} from 'three/webgpu'

import LobbyChandelierGeometry, {lobbyChandelier, lobbyChandelierStemRadius} from '../../src/lib/gallery/LobbyChandelierGeometry.ts'
import {lobbyChandeliers} from '../../src/lib/gallery/lobbyVault.ts'
import {lobbyVaultCollision} from '../../src/lib/gallery/LobbyVaultGeometry.ts'
import {lobbyChandelierPhysics as physics} from '../../src/lib/physics/lobbyChandelier.ts'
import RestlessBody from '../../src/lib/physics/RestlessBody.ts'
import {throwSpeedFor} from '../../src/lib/physics/throwMotion.ts'

await RAPIER.init()
const geometry = new LobbyChandelierGeometry(lobbyChandeliers.anchorY - lobbyChandeliers.y)
afterAll(() => {
  geometry.dispose()
})
/** the physics’ own rate, as `<Physics>` steps it */
const rate = 60
/** about an orb’s size */
const projectileRadius = 0.14
const [upper, lower] = lobbyChandelier.tiers
/**
 * Hangs one chandelier from its boss under the Lobby’s vault, as `LobbyChandelier` does, lays it to rest after its first step like `useRestlessBody` does, waits two seconds and throws a ball of `mass` at the speed the player throws it with, level along −z, from 3 m away at `[x, y]` off the hub, then follows it for `seconds`, laying it to rest again `restAt` seconds after the throw, if given, as when its room drops out of the rooms the player’s whereabouts keep on.
 * Tells whether it still sleeps when the throw comes, whether anything woke it and whether it ever fell asleep again once woken before it was laid to rest again, whether it slept on from the step after that and how far from its rest pose it ended up, how far the hub swings out at most, how much lower than at rest it ever hangs, how far its boss end strays from the boss, how fast it turns about its rod at most, how long a swing back and forth takes, when it last swung out more than 1.5 cm and whether it ever touches the vault.
 */
function simulate(mass: number, [x, y]: readonly [number, number], seconds = 90, restAt?: number) {
  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  world.timestep = 1 / rate
  const [vertices, indices] = lobbyVaultCollision()
  const vault = world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()))
  const hub = lobbyChandeliers.y
  const boss = new Vector3(0, hub + geometry.pivot, 0)
  const anchor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(boss.x, boss.y, boss.z))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, hub, 0).setAngularDamping(physics.angularDamping).setLinearDamping(physics.linearDamping).setCcdEnabled(true).setCanSleep(false).setAdditionalSolverIterations(8))
  world.createCollider(RAPIER.ColliderDesc.cylinder(geometry.stem.halfHeight, lobbyChandelierStemRadius).setTranslation(0, geometry.stem.y, 0).setMass(physics.stemMass), body)
  for (const {radius, y: orbY} of geometry.orbs) {
    world.createCollider(RAPIER.ColliderDesc.ball(radius).setTranslation(0, orbY, 0).setMass(physics.orbMass), body)
  }
  world.createCollider(RAPIER.ColliderDesc.convexHull(geometry.bellCollider)!.setMass(physics.bellMass), body)
  for (const [i, {halfHeight, radius, y: hubY}] of geometry.hubs.entries()) {
    world.createCollider(RAPIER.ColliderDesc.capsule(halfHeight, radius).setTranslation(0, hubY, 0).setMass(physics.hubMasses[i]), body)
  }
  world.createCollider(RAPIER.ColliderDesc.convexHull(geometry.pendantCollider)!.setMass(physics.pendantMass), body)
  for (const hull of geometry.armColliders) {
    world.createCollider(RAPIER.ColliderDesc.convexHull(hull)!.setMass(physics.armMass).setRestitution(0.15), body)
  }
  for (const hull of geometry.ringColliders) {
    world.createCollider(RAPIER.ColliderDesc.convexHull(hull)!.setMass(physics.ringMass).setRestitution(0.15), body)
  }
  world.createImpulseJoint(RAPIER.JointData.spherical(new Vector3, new Vector3(0, geometry.pivot, 0)), anchor, body, true)
  const restless = new RestlessBody(body, new Object3D)
  // The joint wakes it in the first step.
  world.step()
  restless.layToRest()
  const offset = () => Math.hypot(body.translation().x, body.translation().z)
  let touchedVault = false
  const step = () => {
    world.step()
    restless.afterStep()
    world.contactPairsWith(vault, other => {
      world.contactPair(vault, other, manifold => {
        touchedVault ||= other.parent()?.handle === body.handle && manifold.numContacts() > 0
      })
    })
  }
  try {
    for (let i = 0; i < rate * 2; i++) {
      step()
    }
    const rest = {
      asleep: body.isSleeping(),
      offset: offset(),
      y: body.translation().y,
    }
    const projectile = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, hub + y, 3).setLinvel(0, 0, -throwSpeedFor(mass)).setGravityScale(0).setCcdEnabled(true))
    world.createCollider(RAPIER.ColliderDesc.ball(projectileRadius).setMass(mass), projectile)
    let peak = 0
    let lowest = 0
    let drift = 0
    let spin = 0
    let settled = 0
    let woke = false
    let sleptAgain = false
    let restedAsleep = restAt === undefined ? undefined : true
    const crossings: Array<number> = []
    let previous = 0
    const pin = new Vector3
    const turn = new Quaternion
    for (let i = 1; i <= rate * seconds; i++) {
      if (restAt !== undefined && i === Math.round(rate * restAt)) {
        restless.layToRest()
      }
      step()
      if (restAt !== undefined && i >= rate * restAt) {
        restedAsleep &&= body.isSleeping()
        continue
      }
      if (woke) {
        sleptAgain ||= body.isSleeping()
      } else {
        woke = !body.isSleeping()
      }
      const p = body.translation()
      const q = body.rotation()
      peak = Math.max(peak, offset())
      lowest = Math.min(lowest, p.y - rest.y)
      pin.set(0, geometry.pivot, 0).applyQuaternion(turn.set(q.x, q.y, q.z, q.w)).add(new Vector3(p.x, p.y, p.z))
      drift = Math.max(drift, pin.distanceTo(boss))
      spin = Math.max(spin, Math.abs(body.angvel().y))
      if (offset() > 0.015) {
        settled = i / rate
      }
      // The throw swings it along z: count each time it passes back under the boss after the first moments.
      if (i > rate * 3 && Math.sign(p.z) !== Math.sign(previous)) {
        crossings.push(i / rate)
      }
      previous = p.z
    }
    const swings = crossings.slice(0, 9)
    return {
      rest,
      woke,
      sleptAgain,
      restedAsleep,
      /** how far it ended up from where it was made to hang, in position and in turn */
      strayed: {
        distance: Math.hypot(body.translation().x, body.translation().y - hub, body.translation().z),
        angle: turn.set(body.rotation().x, body.rotation().y, body.rotation().z, body.rotation().w).angleTo(new Quaternion),
      },
      peak,
      lowest,
      drift,
      spin,
      settled,
      period: swings.length > 2 ? 2 * (swings.at(-1)! - swings[0]) / (swings.length - 1) : Number.NaN,
      touchedVault,
    }
  } finally {
    restless.dispose()
    world.free()
  }
}
describe('the Lobby’s swinging chandeliers', () => {
  const ring: readonly [number, number] = [lower.radius, lower.y + 0.08]
  const orb = simulate(2, ring)
  test('hang still under their bosses, asleep, swinging about the middle of each, clear of the vault over them', () => {
    expect(orb.rest.asleep).toBe(true)
    expect(orb.rest.offset).toBeLessThan(0.001)
    expect(Math.abs(orb.rest.y - lobbyChandeliers.y)).toBeLessThan(0.001)
    expect(orb.touchedVault).toBe(false)
    expect(orb.drift).toBeLessThan(0.01)
  })
  test('a thrown orb sways one by a few degrees, every four seconds or so, never lower than it hangs, and damping settles it within a minute and a half', () => {
    const degrees = radiansToDegrees(Math.asin(orb.peak / geometry.pivot))
    expect(degrees).toBeGreaterThan(1)
    expect(degrees).toBeLessThan(5)
    expect(orb.period).toBeGreaterThan(3.5)
    expect(orb.period).toBeLessThan(5)
    expect(orb.lowest).toBeGreaterThan(-0.002)
    expect(orb.settled).toBeLessThan(90)
  })
  test('a heavier prop swings it farther, and one that strikes it square on, toward its rod, farther still, without turning it about the rod', () => {
    const heavy = simulate(5, ring)
    expect(heavy.peak).toBeGreaterThan(orb.peak * 1.3)
    expect(heavy.touchedVault).toBe(false)
    expect(heavy.lowest).toBeGreaterThan(-0.002)
    // Off its axis, the strike turns it as well.
    expect(heavy.spin).toBeGreaterThan(0.05)
    const square = simulate(5, [0, ring[1]], 30)
    expect(square.peak).toBeGreaterThan(heavy.peak)
    expect(square.spin).toBeLessThan(0.01)
    expect(square.touchedVault).toBe(false)
  })
  test('an orb thrown at the crown’s candles swings it too, and a miss does not swing it at all, leaving it asleep', () => {
    expect(simulate(2, [upper.radius, upper.y + 0.26], 10).peak).toBeGreaterThan(0.05)
    const miss = simulate(5, [lower.radius + 0.6, lower.y], 10)
    expect(miss.peak).toBeLessThan(0.001)
    expect(miss.woke).toBe(false)
  })
  test('the first strike wakes one, and it never falls asleep again, even once it has settled', () => {
    expect(orb.woke).toBe(true)
    expect(orb.sleptAgain).toBe(false)
  })
  test('laid to rest mid-swing, as when its room drops out of view, one sleeps from the next step on, hanging right where it was made to, its colliders under the vault and all', () => {
    // A second after the throw, it swings at its farthest.
    const laid = simulate(5, ring, 4, 1)
    expect(laid.woke).toBe(true)
    expect(laid.peak).toBeGreaterThan(0.1)
    expect(laid.restedAsleep).toBe(true)
    // Only the ball, still bouncing off it in the step it settles in, nudges it a millimeter or two; on its own it ends up right there.
    expect(laid.strayed.distance).toBeLessThan(0.005)
    expect(laid.strayed.angle).toBeLessThan(0.002)
  })
})
describe('the Lobby chandeliers’ colliders', () => {
  test('follow the wheel rings by arcs short enough to stay within a few centimeters of them, and close each arm’s hull round its cup, candle and drop, leaving the spaces between the arms open', () => {
    expect(geometry.ringColliders).toHaveLength((upper.count + lower.count) * 2)
    expect(geometry.armColliders).toHaveLength(upper.count + lower.count)
    const point = new Vector3
    const middle = new Vector3
    for (const [index, hull] of geometry.ringColliders.entries()) {
      const tier = index < upper.count * 2 ? upper : lower
      middle.set(0, 0, 0)
      for (let i = 0; i < hull.length; i += 3) {
        point.fromArray(hull, i)
        expect(Math.abs(Math.hypot(point.x, point.z) - tier.radius)).toBeLessThan(tier.tube + 0.001)
        middle.add(point.setY(0).normalize())
      }
      // The farther an arc reaches round the ring, the farther its hull’s inner face cuts across the ring’s inside.
      let reach = 0
      for (let i = 0; i < hull.length; i += 3) {
        reach = Math.max(reach, point.fromArray(hull, i).setY(0).angleTo(middle))
      }
      expect(tier.radius * (1 - Math.cos(reach))).toBeLessThan(0.025)
    }
    for (const [index, hull] of geometry.armColliders.entries()) {
      const tier = index < upper.count ? upper : lower
      const angle = (index < upper.count ? index : index - upper.count) / tier.count * Math.PI * 2
      // Every point lies in a slab along its arm no wider than its cup, so the next arm’s hull is far off.
      const across = new Vector3(Math.sin(angle), 0, Math.cos(angle))
      for (let i = 0; i < hull.length; i += 3) {
        expect(Math.abs(point.fromArray(hull, i).dot(across))).toBeLessThan(0.146)
      }
    }
  })
  test('all stay below the boss, the stem’s ending well short of it', () => {
    expect(geometry.stem.y + geometry.stem.halfHeight).toBeLessThan(geometry.pivot - 0.2)
    for (const {radius, y} of geometry.orbs) {
      expect(y + radius).toBeLessThan(geometry.pivot - 0.2)
    }
  })
  test('releases all four owned geometries', () => {
    const owned = new LobbyChandelierGeometry(lobbyChandeliers.anchorY - lobbyChandeliers.y)
    let disposed = 0
    for (const part of [owned.candles, owned.flames, owned.gilt, owned.mount]) {
      part.addEventListener('dispose', () => disposed++)
    }
    owned.dispose()
    expect(disposed).toBe(4)
  })
})
