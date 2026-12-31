import type ArchitectureMaterials from './ArchitectureMaterials.ts'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {vesper} from '#src/lib/gallery/vesper.ts'
import vesperBeads from '#src/lib/gallery/vesperBeads.ts'
import {beadingName} from '#src/lib/materials/vesper/wallLayout.ts'

/** The gilt beads along the baseboards, dados, cornices and arches of the Vesper, in the material of its walls. */
export default function VesperBeading({materials}: {materials: ArchitectureMaterials}) {
  const beads = useDisposable(useMemo(vesperBeads, []))
  return <mesh geometry={beads} material={materials.vesperWall} name={beadingName} position={[vesper.center[0], 0, vesper.center[1]]} receiveShadow userData={{room: 'vesper'}} />
}
