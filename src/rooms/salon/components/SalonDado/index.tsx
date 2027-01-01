import type {Wall} from '#src/lib/gallery.ts'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import MarmoFintoMaterial from '#src/lib/materials/salon/MarmoFintoMaterial.ts'

import DadoGeometry from './DadoGeometry.ts'

/** The dado round the Salon’s walls, painted as black marble round raised yellow tablets, under a gilt chair rail. */
export default function SalonDado({walls}: {walls: ReadonlyArray<Wall>}) {
  const geometry = useDisposable(useMemo(() => new DadoGeometry(walls), [walls]))
  const marble = useDisposable(useMemo(() => new MarmoFintoMaterial, []))
  return <>
    <mesh castShadow geometry={geometry.marble} material={marble} name='salon-dado' receiveShadow />
    <mesh castShadow geometry={geometry.rail} material={metal(metalFinishes.gold)} name='salon-rail' receiveShadow />
  </>
}
