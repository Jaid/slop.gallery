import type {SculptureModelProps} from '#src/sculptures/index.ts'

import {ConvexHullCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {graphicsQuality} from '#src/lib/rendering/graphicsMode.ts'

import Mesh from '../../Mesh.ts'

// Only loaded on demand, or the build would try to bake this one as well.
const {default: CinematicMesh} = graphicsQuality === 'cinematic' ? await import('../../cinematic/Mesh.ts') : {default: undefined}

export default function TheTwelfthHourSculptureModel({mass, material}: SculptureModelProps) {
  const geometry = useDisposable(useMemo(() => (CinematicMesh ? CinematicMesh.build() : Mesh.build()), []))
  return <>
    {geometry.hulls.map(({points, share}, i) => <ConvexHullCollider key={i} args={[points]} mass={mass * share} />)}
    <mesh castShadow geometry={geometry} material={material} name='sculpture-the-twelfth-hour' receiveShadow />
  </>
}
