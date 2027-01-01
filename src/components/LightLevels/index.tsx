import {useFrame, useThree} from '@react-three/fiber'

import {renderShadows} from '#src/lib/rendering/graphicsMode.ts'
import {applyLightLevels} from '#src/lib/rendering/lightLevels.ts'
import {shadowPool} from '#src/lib/rendering/shadowPool.ts'

/** Applies the lights’ gains, tints and whether they shine right before the frame is drawn, after every regular frame callback, so they act on what the lights’ owners set this frame. The shadow pool then copies the lights it shades. */
export default function LightLevels() {
  const scene = useThree(state => state.scene)
  // The finish phase runs after the frame is drawn, too late for lights whose owners set them every frame.
  useFrame(({camera}) => {
    applyLightLevels(scene)
    if (renderShadows) {
      shadowPool.update(scene, camera)
    }
  }, {
    id: 'light-levels',
    before: 'render',
  })
  return null
}
