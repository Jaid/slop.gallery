import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Material} from 'three/webgpu'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {opal, trim} from './Finish.ts'
import {Surface} from './Joinery.ts'
import {plan} from './plan.ts'
import {build, material as limewash} from './plaster.ts'

let finishes: {
  field: Material
  frame: Material
  glass: Material
} | undefined
/** Build together what is culled together: all level and raking runs of the Hallway, or just the solar flight in the Antechamber. */
export default function Ceiling({solar}: {solar?: StairFlight}) {
  const ceiling = useDisposable(useMemo(() => lining(solar), [solar]))
  // Draw the opaque lining before the unmodified slabs so we don’t shade those pixels twice.
  return ceiling.meshes.filter(({geometry}) => geometry.index!.count).map(({geometry, material}) => <mesh key={material.uuid} geometry={geometry} material={material} name={material.name} renderOrder={-1} />)
}

function lining(solar?: StairFlight) {
  // Shared by the ceilings of both rooms and kept for the page, as building their graphs takes longer than building the lining.
  finishes ??= {
    field: limewash(),
    frame: trim(),
    glass: opal(),
  }
  const field = new Surface(finishes.field)
  const frame = new Surface(finishes.frame)
  const glass = new Surface(finishes.glass)
  build(plan(solar), field, frame, glass)
  const meshes = [field, frame, glass].map(surface => ({
    material: surface.material,
    geometry: surface.geometry(),
  }))
  return {
    meshes,
    dispose() {
      for (const {geometry} of meshes) {
        geometry.dispose()
      }
    },
  }
}
