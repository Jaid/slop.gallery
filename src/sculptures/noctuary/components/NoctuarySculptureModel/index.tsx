import type {SculptureModelProps} from '#src/sculptures/index.ts'

import {ConvexHullCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {graphicsQuality} from '#src/lib/rendering/graphicsMode.ts'

import NoctuaryGeometry from '../../NoctuaryGeometry.ts'

const isCinematic = graphicsQuality === 'cinematic'

export default function NoctuarySculptureModel({mass, material}: SculptureModelProps) {
  // The build only bakes the realtime mesh, whose arguments it knows.
  const geometry = useDisposable(useMemo(() => (isCinematic ? new NoctuaryGeometry(isCinematic) : new NoctuaryGeometry), []))
  return <>
    {geometry.hulls.map(({points, share}, i) => <ConvexHullCollider key={i} args={[points]} mass={mass * share} />)}
    <mesh castShadow geometry={geometry} material={material} name='sculpture-noctuary' receiveShadow />
  </>
}
