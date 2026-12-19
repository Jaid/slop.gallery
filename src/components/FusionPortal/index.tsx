import type Fusion from '#src/lib/gallery/fusion/Fusion.ts'

import {useFrame, useThree} from '@react-three/fiber'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {bodyPose, flingPlayer} from '#src/lib/gallery.ts'
import {portalRebound, touchesPortal} from '#src/lib/gallery/fusion/portalFrame.ts'
import {GalleryRenderer} from '#src/lib/rendering/GalleryRenderer.ts'

import PortalShow from './PortalShow.ts'

/** A fusion’s portal, with its light, its sound and what orbits it, for as long as the fusion is open. The player breaks the fusion off by jumping into it, which throws them back the way they came, once its singularity has burst and until its climax begins (see `Fusion.cancel`); walking up to it does nothing, and neither does flying through it, out of the physics. */
export default function FusionPortal({fusion}: {fusion: Fusion}) {
  const renderer = useThree(state => state.renderer)
  const show = useDisposable(useMemo(() => new PortalShow(fusion, renderer instanceof GalleryRenderer ? renderer : undefined), [fusion, renderer]))
  useFrame(({camera}) => {
    if (!bodyPose.flying && !bodyPose.grounded && touchesPortal(fusion.frame, bodyPose) && fusion.cancel()) {
      flingPlayer(portalRebound(fusion.frame, bodyPose))
    }
    show.update(fusion.elapsed(), camera)
  })
  return <primitive object={show.root} />
}
