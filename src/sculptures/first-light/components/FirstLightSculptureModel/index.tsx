import type {SculptureModelProps} from '#src/sculptures/index.ts'

import {ConvexHullCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import FirstLightGeometry from '../../FirstLightGeometry.ts'

export default function FirstLightSculptureModel({mass, material}: SculptureModelProps) {
  const geometry = useDisposable(useMemo(() => new FirstLightGeometry, []))
  return <>
    {geometry.hulls.map(({points, share}, i) => <ConvexHullCollider key={i} args={[points]} mass={mass * share} />)}
    <mesh castShadow geometry={geometry} material={material} name='sculpture-first-light' receiveShadow />
  </>
}
