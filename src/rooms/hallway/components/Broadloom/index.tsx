import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {hallwayCarpet} from '#src/lib/gallery/hallwayCarpet.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import BroadloomGeometry from './BroadloomGeometry.ts'
import PileMaterial from './PileMaterial.ts'
import Saddles from './Saddles.ts'

/** The Hallway’s fitted carpet over its floors and stairs, held down by brass wherever it meets stone. The slabs and steps under it stay open where it lies. */
export default function Broadloom() {
  const carpet = useDisposable(useMemo(() => new BroadloomGeometry, []))
  const saddles = useDisposable(useMemo(() => new Saddles, []))
  const pile = useDisposable(useMemo(() => new PileMaterial(hallwayCarpet(environmentSeed)), []))
  return <>
    <mesh castShadow geometry={carpet} material={pile} name='hallway-broadloom' receiveShadow />
    <mesh castShadow geometry={saddles} material={metal(metalFinishes.brass)} name='hallway-saddles' receiveShadow />
  </>
}
