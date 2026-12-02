import type {Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import SolarStairFlight, {stairCeiling, stairRoofThickness, stairStone} from '#component/SolarStairFlight'
import Box from '#src/components/Scene/primitives.tsx'
import SolidBox from '#src/components/Scene/SolidBox.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {hallwayFloors, hallwayLights, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'
import PlankFloorMaterial, {siennaFloorPlanks} from '#src/lib/materials/PlankFloorMaterial.ts'

/** Two level runs meet at the elbow without a wall, lip or overlapping slab. The flight and all three floors are in the museum’s frame. */
export default function HallwayRoom({stone}: {stone: Texture}) {
  const oak = useDisposable(useMemo(() => new PlankFloorMaterial({
    ...siennaFloorPlanks,
    axis: 'z',
  }, false), []))
  return <StaticBatch name='hallway-room'>
    <SolarStairFlight flight={hallwayStairs} stone={stone} />
    <RigidBody colliders={false} type='fixed'>
      {Object.entries(hallwayFloors).map(([id, {center: [x, z], size: [w, d], floorY, thickness}]) => <group key={id}>
        <SolidBox color={stairStone} map={stone} material={id === 'landing' ? undefined : oak} name={`hallway-${id}-floor`} position={[x, floorY - thickness / 2, z]} size={[w, thickness, d]} />
        <SolidBox color={stairCeiling} position={[x, floorY + hallwayStairs.headroom, z]} size={[w, stairRoofThickness, d]} />
      </group>)}
    </RigidBody>
    {/* Shallow plaster ceiling ribs break the long run into three bays without competing with the paper. */}
    {[0.25, 0.5, 0.75].map(t => {
      const {center: [x, z], size: [width, depth], floorY} = hallwayFloors.gallery
      return <Box key={t} color={hsl.integer(80, 29, 90)} position={[x, floorY + hallwayStairs.headroom - stairRoofThickness / 2 - 0.032, z + (t - 0.5) * depth]} size={[width, 0.064, 0.14]} />
    })}
    <group position={hallwayOrigin}>
      {Object.entries(hallwayLights).map(([id, position]) => <group key={id} name={`hallway-${id}-opal`} position={position}>
        {/* Stepped escutcheon and an opal button, the eight facets picking up the lantern in the solar hall. */}
        <mesh position-y={0.25}><cylinderGeometry args={[0.4, 0.35, 0.09, 8]} /><meshStandardNodeMaterial color={hsl.integer(47, 42, 24)} roughness={0.42} /></mesh>
        <mesh position-y={0.19}><cylinderGeometry args={[0.27, 0.26, 0.04, 32]} /><meshStandardNodeMaterial color={hsl.integer(73, 48, 61)} metalness={0.5} roughness={0.36} /></mesh>
        <mesh position-y={0.17} scale={[0.25, 0.12, 0.25]}><sphereGeometry args={[1, 24, 12]} /><meshStandardNodeMaterial color={hsl.integer(86, 66, 94)} emissive={hsl.integer(77, 87, 91)} emissiveIntensity={1.2} roughness={0.32} /></mesh>
      </group>)}
    </group>
  </StaticBatch>
}
