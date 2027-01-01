import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

import loadRug from './loadRug.ts'
import {readLodgeRug} from './parameter.ts'

// Wait for just this drawing with the room. Make its resources only when the rug mounts.
const study = await loadRug(readLodgeRug())

export default function LodgeRug() {
  const geometry = useDisposable(useMemo(() => study.geometry(), []))
  const material = useDisposable(useMemo(() => study.material(), []))
  return <mesh geometry={geometry} material={material} name='lodge-rug' position={lodgeInterior.rug.position} receiveShadow />
}
