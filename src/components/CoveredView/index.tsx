import {useThree} from '@react-three/fiber'
import {useLayoutEffect} from 'react'
import {PerspectiveCamera} from 'three/webgpu'

import {coverView} from '#src/lib/rendering/coveredView.ts'
import {coveredWidth, useWorldTuningPanel} from '#src/lib/worldTuning/panel.ts'

/** Centers the game camera’s view on what the world tuning panel leaves free of the canvas, so showing or hiding the panel moves the view instead of resizing the canvas. */
export default function CoveredView() {
  const camera = useThree(state => state.camera)
  const get = useThree(state => state.get)
  const open = useWorldTuningPanel(state => state.open)
  useLayoutEffect(() => {
    if (!open || !(camera instanceof PerspectiveCamera)) {
      return
    }
    return coverView(camera, () => ({left: coveredWidth / get().size.width}))
  }, [camera, get, open])
  return null
}
