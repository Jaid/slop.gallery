import type {Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'

import Broadloom from '#component/Broadloom'
import SolarStairFlight, {stairCeiling, stairRoofThickness, stairStone} from '#component/SolarStairFlight'
import OpenBox from '#src/components/Scene/OpenBox.tsx'
import SolidBox from '#src/components/Scene/SolidBox.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import Ceiling from '#src/components/SolarStairFlight/ceiling/index.tsx'
import {hallwayFlights, hallwayFloors, hallwayStairBlocks} from '#src/lib/gallery/hallway.ts'

import Dresser from '../Dresser/index.tsx'

const {headroom} = hallwayFlights[0]

/** The level runs meet at their corners without a wall, lip or overlapping slab, and one carpet covers them and the flights between them. The flights and all the floors are in the museum’s frame. */
export default function HallwayRoom({stone}: {stone: Texture}) {
  return <StaticBatch name='hallway-room'>
    <Broadloom room='hallway' />
    {hallwayFlights.map(flight => <SolarStairFlight key={flight.id} blocks={hallwayStairBlocks(flight)} flight={flight} stone={stone} />)}
    <RigidBody colliders={false} type='fixed'>
      {Object.entries(hallwayFloors).map(([id, {center: [x, z], size: [w, d], floorY, thickness}]) => <group key={id}>
        <OpenBox color={stairStone} map={stone} name={`hallway-${id}-floor`} position={[x, floorY - thickness / 2, z]} size={[w, thickness, d]} />
        <SolidBox color={stairCeiling} position={[x, floorY + headroom, z]} size={[w, stairRoofThickness, d]} />
      </group>)}
    </RigidBody>
    <Ceiling />
    <Dresser />
  </StaticBatch>
}
