import type {Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import hsl from 'okhsl'

import Box from '#src/components/Scene/primitives.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {hallwayFixtures, hallwaySlabs, hallwayStairs} from '#src/lib/gallery/hallway.ts'
import SolarFlight, {solarCeilingColor, solarFloorColor} from '#src/rooms/lib/components/SolarFlight.tsx'

export default function HallwayRoom({stone}: {stone: Texture}) {
  return <StaticBatch name='hallway-shell'>
    <SolarFlight blocks={hallwayStairs.blocks} flight={hallwayStairs} stone={stone} />
    <RigidBody colliders={false} type='fixed'>
      {hallwaySlabs.map(({position, size, ceiling}, index) => <group key={index}>
        <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} position={position} />
        <Box color={ceiling ? solarCeilingColor : solarFloorColor} map={ceiling ? undefined : stone} name={ceiling ? 'hallway-ceiling' : 'hallway-floor'} position={position} size={size} />
      </group>)}
    </RigidBody>
    {Object.entries(hallwayFixtures).map(([id, position]) => <group key={id} position={position} rotation-x={id === 'stairs' ? -Math.atan(hallwayStairs.slope) : 0}>
      <mesh position-y={-0.037}><cylinderGeometry args={[0.22, 0.21, 0.075, 32]} /><meshStandardNodeMaterial color={hsl.integer(76, 25, 30)} metalness={0.55} roughness={0.4} /></mesh>
      <mesh position-y={-0.087}><cylinderGeometry args={[0.197, 0.175, 0.045, 32]} /><meshStandardNodeMaterial color={hsl.integer(85, 44, 94)} emissive={hsl.integer(81, 77, 89)} emissiveIntensity={0.85} roughness={0.32} /></mesh>
    </group>)}
  </StaticBatch>
}
