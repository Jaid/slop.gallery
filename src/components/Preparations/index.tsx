import type {Preparation} from '#src/lib/gallery/preparation/index.ts'

import {useFrame, useThree} from '@react-three/fiber'
import {useLayoutEffect} from 'react'

import {preparationItem, usePreparations} from '#src/lib/gallery/preparation/index.ts'
import {loadingItems} from '#src/lib/loadingItems.ts'

/**
 * Everything prepared ahead of the moment it shows, in whichever world is loaded, like what the `load_fusion`, `load_orb` and `load_frame` WebMCP tools ask for and what picking up an orb asks for: each drawn at a scale of 0 where the camera was as it came, so the shadow maps of the lamps around draw it too, until it is done, and hidden afterward.
 * Their parts start drawing one a frame, the earliest preparation’s first, as each builds its node graphs in the frame it first draws. A preparation is done once nothing it draws changed for a while and nothing but preparations is loading, so the pipelines it asked for have compiled.
 */
export default function Preparations() {
  const preparations = usePreparations(state => state.preparations)
  useFrame(() => {
    const pending = preparations.filter(preparation => !preparation.done)
    if (!pending.length) {
      return
    }
    const othersLoading = loadingItems().some(item => !item.startsWith(preparationItem))
    for (const preparation of pending) {
      preparation.advance(othersLoading)
    }
    for (const preparation of pending) {
      if (preparation.reveal()) {
        break
      }
    }
  })
  return preparations.map(preparation => <Prepared key={preparation.id} preparation={preparation} />)
}

/** One preparation, placed where the camera is as it mounts. */
function Prepared({preparation}: {preparation: Preparation}) {
  const camera = useThree(state => state.camera)
  // Before the first frame draws it, so it starts drawing from there.
  useLayoutEffect(() => {
    camera.getWorldPosition(preparation.root.position)
    preparation.mount()
  }, [camera, preparation])
  return <primitive object={preparation.root}>{preparation.render()}</primitive>
}
