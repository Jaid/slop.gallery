// Lays restless bodies to rest as the player’s whereabouts change.
import '../../src/lib/physics/useRestlessBody.ts'

import {afterEach, beforeEach, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {Object3D} from 'three/webgpu'

import {useGallery} from '../../src/lib/gallery/store.ts'
import RestlessBody from '../../src/lib/physics/RestlessBody.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

await RAPIER.init()
/** each test’s own world, so bodies of an earlier one never swing into its own */
let world: RAPIER.World
const bodies: Array<RestlessBody> = []
const initialWhereabouts = useGallery.getState().whereabouts
beforeEach(() => {
  world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  world.timestep = 1 / 60
})
afterEach(() => {
  for (const body of bodies.splice(0)) {
    body.dispose()
  }
  useGallery.setState({whereabouts: initialWhereabouts})
  world.free()
})
/** Steps the world as `<Physics>` does with `useRestlessBody`, every restless body looked after after each step. */
const steps = (count: number) => {
  for (let i = 0; i < count; i++) {
    world.step()
    for (const body of RestlessBody.all()) {
      body.afterStep()
    }
  }
}
/** A 30 kg ball hanging 5 m below a fixed point at `x`, never falling asleep by itself, as a restless body of `room` that, like `useRestlessBody` does, is laid to rest after its first step, drawn by an object that react-three-rapier moved along until then. */
function hang(x: number, room?: string) {
  const anchor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, 10, 0))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 5, 0).setCanSleep(false))
  world.createCollider(RAPIER.ColliderDesc.ball(0.5).setMass(30), body)
  world.createImpulseJoint(RAPIER.JointData.spherical({
    x: 0,
    y: 0,
    z: 0,
  }, {
    x: 0,
    y: 5,
    z: 0,
  }), anchor, body, true)
  const object = new Object3D
  object.position.set(x, 5, 0)
  const restless = new RestlessBody(body, object, room)
  bodies.push(restless)
  world.step()
  restless.layToRest()
  steps(1)
  return {
    body,
    object,
    restless,
  }
}
/** Strikes the body sideways and lets it swing for a second, drawing it where it swings to, as react-three-rapier does with an awake body. */
function strike({body, object}: ReturnType<typeof hang>) {
  body.applyImpulse({
    x: 60,
    y: 0,
    z: 0,
  }, true)
  steps(60)
  const {x, y, z} = body.translation()
  object.position.set(x, y, z)
  object.rotateZ(0.2)
}
describe('restless bodies', () => {
  test('hang asleep after their first step, in the pose they were made in, until something touches them, and never fall asleep by themselves from then on', () => {
    const hung = hang(0, 'lobby')
    steps(120)
    expect(hung.body.isSleeping()).toBe(true)
    expect(hung.body.translation()).toEqual({
      x: 0,
      y: 5,
      z: 0,
    })
    strike(hung)
    expect(hung.body.isSleeping()).toBe(false)
    steps(60 * 60)
    expect(hung.body.isSleeping()).toBe(false)
  })
  test('are laid to rest in the pose they were made in, still, and drawn there, as their room drops out of the rooms the player’s whereabouts keep on', () => {
    const lobby = hang(0, 'lobby')
    const sienna = hang(20, 'sienna')
    strike(lobby)
    strike(sienna)
    // From the Corridor, the Sienna stays in view, but the Lobby doesn’t.
    expect(slopGallery.activeRooms(['corridor'])).toContain('sienna')
    expect(slopGallery.activeRooms(['corridor'])).not.toContain('lobby')
    useGallery.setState({whereabouts: ['corridor']})
    // Back in its pose at once, and asleep from the next step on.
    expect(lobby.body.translation()).toEqual({
      x: 0,
      y: 5,
      z: 0,
    })
    expect(lobby.body.rotation()).toEqual({
      x: 0,
      y: 0,
      z: 0,
      w: 1,
    })
    expect(lobby.body.linvel()).toEqual({
      x: 0,
      y: 0,
      z: 0,
    })
    expect(lobby.body.angvel()).toEqual({
      x: 0,
      y: 0,
      z: 0,
    })
    expect(lobby.object.position.toArray()).toEqual([0, 5, 0])
    expect(lobby.object.quaternion.toArray()).toEqual([0, 0, 0, 1])
    // Its colliders follow with the next step, after which it sleeps on there.
    steps(1)
    expect(sienna.body.isSleeping()).toBe(false)
    expect(lobby.body.isSleeping()).toBe(true)
    steps(120)
    expect(lobby.body.isSleeping()).toBe(true)
    expect(lobby.body.collider(0).translation()).toEqual({
      x: 0,
      y: 5,
      z: 0,
    })
    // Neither does Moonfall keep the Sienna on.
    useGallery.setState({whereabouts: ['moonfall']})
    steps(1)
    expect(sienna.body.isSleeping()).toBe(true)
    expect(sienna.body.translation()).toEqual({
      x: 20,
      y: 5,
      z: 0,
    })
  })
  test('woken again, swing as before and only rest again once their room drops out anew', () => {
    const hung = hang(0, 'lobby')
    useGallery.setState({whereabouts: ['moonfall']})
    strike(hung)
    expect(hung.body.translation().x).toBeGreaterThan(0.3)
    // Still out of the rooms kept on, it swings on until the whereabouts change.
    steps(60)
    expect(hung.body.isSleeping()).toBe(false)
    useGallery.setState({whereabouts: ['moonfall', 'lobby']})
    steps(1)
    expect(hung.body.isSleeping()).toBe(false)
    useGallery.setState({whereabouts: ['lodge']})
    steps(1)
    expect(hung.body.isSleeping()).toBe(true)
  })
  test('of no room, or disposed of, stay as they are', () => {
    const roomless = hang(0)
    const disposed = hang(20, 'lobby')
    disposed.restless.dispose()
    strike(roomless)
    strike(disposed)
    useGallery.setState({whereabouts: ['moonfall']})
    steps(1)
    expect(roomless.body.isSleeping()).toBe(false)
    expect(disposed.body.isSleeping()).toBe(false)
  })
})
describe('the gallery’s active rooms', () => {
  test('are the player’s room and every room its fences keep enabled, each once', () => {
    expect(slopGallery.activeRooms(['moonfall'])).toEqual(['moonfall', 'antechamber', 'exhibition', 'oculus'])
    const lobby = slopGallery.activeRooms(['lobby', 'lobby-north'])
    expect(lobby[0]).toBe('lobby')
    const distinct = new Set(lobby)
    expect(distinct.size).toBe(lobby.length)
    expect(lobby).toContain('sienna')
  })
})
