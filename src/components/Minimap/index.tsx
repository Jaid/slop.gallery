import {Suspense, useSyncExternalStore} from 'react'

import {cameraPose, useGallery} from '#src/lib/gallery.ts'
import usePortraitsInReach from '#src/lib/gallery/usePortraitsInReach.ts'
import subscribeToFrames from '#src/lib/subscribeToFrames.ts'
import {mapFloorTitles} from '#src/worlds/base/World.ts'
import world from '#src/worlds/current.ts'

import css from './style.module.sass'

const {Minimap: WorldMinimap} = world

/** The world’s map of the floor the player is on, which follows the player to another floor, like a teleport behind the menu. */
export default function Minimap() {
  const room = useGallery(s => s.room)
  const portraits = usePortraitsInReach()
  const playerFloor = () => world.mapFloor(world.roomById(room), cameraPose.position)
  const floor = useSyncExternalStore(subscribeToFrames, playerFloor, playerFloor)
  return <section className={css.container} aria-label={`${mapFloorTitles[floor]} gallery map`} data-testid='minimap'>
    <Suspense><WorldMinimap floor={floor} portraits={portraits} pose={cameraPose} room={room} /></Suspense>
  </section>
}
