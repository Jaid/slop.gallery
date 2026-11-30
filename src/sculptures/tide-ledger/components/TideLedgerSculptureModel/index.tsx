import type {SculptureModelProps} from '#src/sculptures/index.ts'

import {ConvexHullCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import TideLedgerGeometry from '../../TideLedgerGeometry.ts'

export default function TideLedgerSculptureModel({mass, material}: SculptureModelProps) {
  const geometry = useDisposable(useMemo(() => new TideLedgerGeometry, []))
  return <>
    {geometry.hulls.map(({points, share}, i) => <ConvexHullCollider key={i} args={[points]} mass={mass * share} />)}
    <mesh castShadow geometry={geometry} material={material} name='sculpture-tide-ledger' receiveShadow />
  </>
}
