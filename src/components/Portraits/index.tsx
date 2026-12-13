import type {Group} from 'three/webgpu'

import Branch from 'branch-component'
import {useEffect, useRef} from 'react'

import Portrait from '#component/Portrait'
import WallDust from '#component/WallDust'
import {useGallery} from '#src/lib/gallery.ts'
import GazeVisuals from '#src/lib/gallery/interpretation/GazeVisuals.ts'
import usePortraitsInReach from '#src/lib/gallery/usePortraitsInReach.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

/** Every artwork of the collection, hung or loose, in whichever world is loaded, but those hanging in rooms out of its reach, and in heavy graphics the dust they knock off their walls as they hang. */
export default function Portraits() {
  const portraits = usePortraitsInReach()
  const ready = useGallery(state => state.ready)
  return <>
    {portraits.map(p => <Portrait key={p.id} portrait={p} />)}
    <Branch if={isHeavy} then={WallDust} />
    <Branch not={ready} then={GazeWarmup} />
  </>
}

/** Visuals of the curator’s gaze, invisible behind the loading screen, which compile their pipelines there and wait for the first gaze afterward, so it shows at once. */
function GazeWarmup() {
  const holder = useRef<Group>(null)
  useEffect(() => {
    const group = holder.current
    if (!group) {
      return
    }
    const visuals = GazeVisuals.take()
    group.add(visuals.root)
    return () => {
      group.remove(visuals.root)
      visuals.release()
    }
  }, [])
  return <group name='gaze-warmup' ref={holder} />
}
