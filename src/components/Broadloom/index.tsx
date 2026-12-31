import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import BroadloomGeometry from './BroadloomGeometry.ts'
import parts from './parts.ts'
import {pile} from './PileMaterial.ts'
import Saddles from './Saddles.ts'

/** The Hallway’s fitted carpet over its floors and stairs and on down the flight into the solar hall, as far as the `room` draws it, held down by brass wherever it meets stone. The slabs and steps under it stay open where it lies. */
export default function Broadloom({room}: {room: keyof typeof parts}) {
  const part = parts[room]
  const carpet = useDisposable(useMemo(() => new BroadloomGeometry(part), [part]))
  const saddles = useDisposable(useMemo(() => new Saddles(part.thresholds), [part]))
  return <>
    <mesh castShadow geometry={carpet} material={pile()} name={`${room}-broadloom`} receiveShadow />
    <mesh castShadow geometry={saddles} material={metal(metalFinishes.brass)} name={`${room}-saddles`} receiveShadow />
  </>
}
