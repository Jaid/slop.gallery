import type {Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import SolarStairFlight, {stairCeiling, stairRoofThickness} from '#component/SolarStairFlight'
import SolidBox from '#src/components/Scene/SolidBox.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import Ceiling from '#src/components/SolarStairFlight/ceiling/index.tsx'
import {hallwayFlights, hallwayFloors, hallwayStairBlocks} from '#src/lib/gallery/hallway.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'
import {siennaFloorboards} from '#src/lib/materials/woods.ts'

const {headroom} = hallwayFlights[0]

/** The level runs meet at their corners without a wall, lip or overlapping slab, all floored in the Sienna’s oak. The flights and all the floors are in the museum’s frame. */
export default function HallwayRoom({stone}: {stone: Texture}) {
  const oak = useDisposable(useMemo(() => new PlankFloorMaterial({
    ...siennaFloorboards,
    layout: {
      ...siennaFloorboards.layout,
      angle: Math.PI / 2,
    },
  }, false), []))
  return <StaticBatch name='hallway-room'>
    {hallwayFlights.map(flight => <SolarStairFlight key={flight.id} blocks={hallwayStairBlocks(flight)} flight={flight} stone={stone} />)}
    <RigidBody colliders={false} type='fixed'>
      {Object.entries(hallwayFloors).map(([id, {center: [x, z], size: [w, d], floorY, thickness}]) => <group key={id}>
        <SolidBox material={oak} name={`hallway-${id}-floor`} position={[x, floorY - thickness / 2, z]} size={[w, thickness, d]} />
        <SolidBox color={stairCeiling} position={[x, floorY + headroom, z]} size={[w, stairRoofThickness, d]} />
      </group>)}
    </RigidBody>
    <Ceiling />
  </StaticBatch>
}
