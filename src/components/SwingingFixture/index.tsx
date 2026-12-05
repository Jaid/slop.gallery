import type {RapierRigidBody} from '@react-three/rapier'
import type {Vec3} from 'math'
import type {ReactNode} from 'react'
import type {Object3D} from 'three/webgpu'

import {useFrame} from '@react-three/fiber'
import {RigidBody, useAfterPhysicsStep, useSphericalJoint} from '@react-three/rapier'
import {useRef} from 'react'

import {useLamp} from '#src/lib/rendering/lamps.ts'

/**
 * A fixture hanging freely from a point over its parent’s origin, like a chandelier, which swings about that point wherever anything thrown or pushed strikes it, and carries the lamp with the global id `lamp` along: a dynamic body on a ball joint, its colliders, meshes and mass all its children’s.
 * No canned animation: it only moves as the physics moves it, and hangs still otherwise.
 * It hangs asleep, costing the physics nothing, until something first strikes it, and never falls asleep again from then on.
 */
export default function SwingingFixture({angularDamping, children, lamp: lampId, light, linearDamping, pivot}: {
  angularDamping: number
  /** the fixture’s colliders, each with its mass, and its meshes, around its origin as it hangs at rest */
  children: ReactNode
  /** the global id of the room’s lamp the fixture carries */
  lamp: string
  /** where the lamp hangs from the fixture, relative to its origin */
  light: Vec3
  linearDamping: number
  /** the point it swings about, relative to its origin, which stays where it is */
  pivot: Vec3
}) {
  const anchor = useRef<RapierRigidBody>(null!)
  const fixture = useRef<RapierRigidBody>(null!)
  useSphericalJoint(anchor, fixture, [[0, 0, 0], pivot])
  // Put to sleep after its first step: the joint wakes both bodies in that step, which would undo a sleep from before it. The first touch wakes it again.
  const laidToSleep = useRef(false)
  useAfterPhysicsStep(() => {
    if (!laidToSleep.current) {
      laidToSleep.current = true
      fixture.current.sleep()
    }
  })
  const source = useRef<Object3D>(null)
  const lamp = useLamp(lampId)
  useFrame(() => {
    const lit = lamp()
    if (lit && source.current) {
      source.current.updateWorldMatrix(true, false)
      source.current.getWorldPosition(lit.position)
    }
  })
  return <>
    <RigidBody colliders={false} position={pivot} type='fixed' ref={anchor} />
    {/* Never falls asleep once woken: a gentle swing moves slower than Rapier puts bodies to sleep at, which would stop it dead mid-swing. */}
    <RigidBody additionalSolverIterations={8} angularDamping={angularDamping} canSleep={false} ccd colliders={false} linearDamping={linearDamping} ref={fixture}>
      {children}
      <object3D position={light} ref={source} />
    </RigidBody>
  </>
}
