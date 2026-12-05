import type {RapierRigidBody} from '@react-three/rapier'
import type {RefObject} from 'react'
import type {Object3D} from 'three/webgpu'

import {useAfterPhysicsStep, useBeforePhysicsStep, useRapier} from '@react-three/rapier'
import {useEffect, useRef} from 'react'

import {useGallery} from '#src/lib/gallery/store.ts'
import world from '#src/worlds/current.ts'

import RestlessBody from './RestlessBody.ts'

// Whatever the player’s whereabouts no longer keep on is out of sight, where a fixture would only swing on unseen.
useGallery.subscribe(({whereabouts}, previous) => {
  if (whereabouts === previous.whereabouts) {
    return
  }
  const rooms = world.activeRooms(whereabouts)
  if (rooms) {
    RestlessBody.layToRestOutside(rooms)
  }
})
/** The room of the current world the object belongs to: the nearest that one above it names in `userData.room`, which World sets on everything a room builds; undefined outside of every room. */
const roomOf = (object: Object3D) => {
  for (let ancestor: Object3D | null = object; ancestor; ancestor = ancestor.parent) {
    const {room} = ancestor.userData as {room?: unknown}
    if (typeof room === 'string') {
      return world.roomById(room) ? room : undefined
    }
  }
}

/**
 * Makes the dynamic body a {@link RestlessBody} of the room it is mounted in: give it `canSleep={false}`, so it never falls asleep by itself, and this lays it to rest after its first step and again whenever its room drops out of the rooms the player’s whereabouts keep on (`World.activeRooms`), each time back in the pose it was made in and asleep from the step after, until something touches it.
 * Laid to rest any earlier, the joints made with it would wake it again in that step.
 */
export default function useRestlessBody(body: RefObject<RapierRigidBody | null>) {
  const {rigidBodyStates} = useRapier()
  const restless = useRef<RestlessBody>(null)
  const laid = useRef(false)
  useBeforePhysicsStep(() => {
    if (restless.current || !body.current) {
      return
    }
    const state = rigidBodyStates.get(body.current.handle)
    if (state) {
      restless.current = new RestlessBody(body.current, state.object, roomOf(state.object))
    }
  })
  useAfterPhysicsStep(() => {
    if (!restless.current) {
      return
    }
    restless.current.afterStep()
    if (!laid.current) {
      laid.current = true
      restless.current.layToRest()
    }
  })
  useEffect(() => () => {
    restless.current?.dispose()
    restless.current = null
    laid.current = false
  }, [])
}
