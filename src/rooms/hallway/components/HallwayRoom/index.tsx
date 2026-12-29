import type {Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import SolarStairFlight, {stairCeiling, stairRoofThickness} from '#component/SolarStairFlight'
import Box from '#src/components/Scene/primitives.tsx'
import SolidBox from '#src/components/Scene/SolidBox.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {hallwayEdges, hallwayFlights, hallwayFloors, hallwayLights, hallwayOrigin, hallwayStairBlocks} from '#src/lib/gallery/hallway.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'
import {siennaFloorboards} from '#src/lib/materials/woods.ts'

const {headroom} = hallwayFlights[0]
const {back, east, west} = hallwayFloors
const [backLampX] = hallwayLights.back
/** where the ribs cross the runs, in museum meters along them, each run’s lamp in the middle of a bay */
const ribs = [
  // three bays across either room over a hall
  ...[east, west].flatMap(floor => [1 / 3, 2 / 3].map(t => ({
    floor,
    at: hallwayOrigin[2] + t * floor.size[1],
    across: false,
  }))),
  // Along the lower passage, whose ribs run across it: where it leaves the landing and where the east flight climbs on from it, which lie as far either side of its middle lamp, and halfway to them from it.
  ...[hallwayEdges.landingEast, hallwayEdges.eastFoot].flatMap(x => [x, (x + backLampX + hallwayOrigin[0]) / 2]).map(at => ({
    floor: back,
    at,
    across: true,
  })),
]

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
    {/* Shallow plaster ceiling ribs break the long runs into bays without competing with the paper. */}
    {ribs.map(({floor: {center: [x, z], size: [width, depth], floorY}, at, across}) => <Box key={`${x} ${across} ${at}`} color={hsl.integer(80, 29, 90)} position={across ? [at, floorY + headroom - stairRoofThickness / 2 - 0.032, z] : [x, floorY + headroom - stairRoofThickness / 2 - 0.032, at]} size={across ? [0.14, 0.064, depth] : [width, 0.064, 0.14]} />)}
    <group position={hallwayOrigin}>
      {Object.entries(hallwayLights).map(([id, position]) => <group key={id} name={`hallway-${id}-opal`} position={position}>
        {/* Stepped escutcheon and an opal button, the eight facets picking up the lantern in the solar hall. */}
        <mesh position-y={0.25}><cylinderGeometry args={[0.4, 0.35, 0.09, 8]} /><meshStandardNodeMaterial color={hsl.integer(47, 42, 24)} roughness={0.42} /></mesh>
        <mesh material={metal(metalFinishes.brass)} position-y={0.19}><cylinderGeometry args={[0.27, 0.26, 0.04, 32]} /></mesh>
        <mesh position-y={0.17} scale={[0.25, 0.12, 0.25]}><sphereGeometry args={[1, 24, 12]} /><meshStandardNodeMaterial color={hsl.integer(86, 66, 94)} emissive={hsl.integer(77, 87, 91)} emissiveIntensity={1.2} roughness={0.32} /></mesh>
      </group>)}
    </group>
  </StaticBatch>
}
