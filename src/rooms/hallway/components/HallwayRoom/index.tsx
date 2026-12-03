import type {HallwayFloor} from '#src/lib/gallery/hallway.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import Branch from 'branch-component'
import hsl from 'okhsl'

import Box from '#src/components/Scene/primitives.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {baseboardCapFront} from '#src/lib/gallery/architectureDimensions.ts'
import {hallwayFloors, hallwayLanding, hallwayLandingSlab, hallwayStairs, hallwayUpperSlab} from '#src/lib/gallery/hallway.ts'
import {hallwayLampDrop} from '#src/rooms/hallway/Hallway.ts'

const brass = hsl.integer(82, 54, 63)
const brassFinish = {
  color: brass,
  metalness: 0.62,
  roughness: 0.38,
}
const stairStone = hsl.integer(84, 22, 70)
const ceilingColor = hsl.integer(88, 32, 85)
const flight = hallwayStairs
const roof = flight.beam(flight.headroom, 0.18, flight.width)
/** the slabs under the landing and the upper floor and the ceilings over them, as boxes in the museum’s meters */
const slabs = hallwayFloors.flatMap(({center: [x, z], size: [width, depth], floorY, height}: HallwayFloor) => {
  const {floor, ceiling} = floorY === hallwayLanding.floorY ? hallwayLandingSlab : hallwayUpperSlab
  return [
    {
      position: [x, floorY - floor / 2, z] as Vec3,
      size: [width, floor, depth] as Vec3,
      floor: true,
    },
    {
      position: [x, floorY + height, z] as Vec3,
      size: [width, ceiling, depth] as Vec3,
      floor: false,
    },
  ]
})
/**
 * The stone pier closing the end of the wall between both flights on the landing, where the Antechamber’s marmorino and the Hallway’s paper meet back to back: as wide as their baseboards stand out on either side and up to the landing’s ceiling.
 */
const pier = {
  position: [flight.start[0] + flight.width / 2, hallwayLanding.floorY + hallwayLanding.height / 2, flight.end[2] + 0.06] as Vec3,
  size: [baseboardCapFront * 2 + 0.04, hallwayLanding.height, 0.12] as Vec3,
}
/**
 * The Hallway’s floors, ceilings and flight, in the museum’s meters: stone slabs and treads with brass nosings like the Antechamber’s flight, a brass handrail on brackets along either wall of the flight, a stone pier ending the wall between both flights and a brass lantern under every ceiling.
 */
export default function HallwayRoom({stone}: {stone: Texture}) {
  return <StaticBatch name='hallway'>
    <RigidBody colliders={false} type='fixed'>
      {slabs.map(({position, size, floor}, i) => <group key={i}>
        <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} position={position} />
        <Box color={floor ? stairStone : ceilingColor} map={floor ? stone : undefined} name={floor ? 'hallway-floor' : 'hallway-ceiling'} position={position} size={size} />
      </group>)}
      {flight.blocks.map(({direction, position, size, top, tread}, i) => <group key={i}>
        <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} position={position} />
        <Box color={stairStone} map={stone} name='hallway-stair-block' position={position} size={size} />
        {/* A brass strip along the nosing of every tread, the edge toward the foot of the flight, but the lowest, which lies level with the landing. */}
        <Branch if={tread && top > hallwayLanding.floorY + 1e-6}><Box {...brassFinish} position={[position[0], top, position[2] + direction * (size[2] / 2 - 0.042)]} size={[flight.width - 0.34, 0.004, 0.02]} /></Branch>
      </group>)}
      <CuboidCollider args={[pier.size[0] / 2, pier.size[1] / 2, pier.size[2] / 2]} position={pier.position} />
      <Box {...pier} color={stairStone} map={stone} name='hallway-pier' />
      <CuboidCollider args={[roof.size[0] / 2, roof.size[1] / 2, roof.size[2] / 2]} position={roof.position} rotation={roof.rotation} />
      <Box {...roof} color={ceilingColor} name='hallway-stair-roof' />
      {[-1, 1].map(side => {
        const rail = flight.beam(0.98, 0.075, 0.09, side * (flight.width / 2 - 0.19))
        return <group key={side}>
          <CuboidCollider args={[rail.size[0] / 2, rail.size[1] / 2, rail.size[2] / 2]} position={rail.position} rotation={rail.rotation} />
          <Box {...rail} {...brassFinish} />
          {/* Brackets from the rail back to its wall. */}
          {[0.08, 0.36, 0.64, 0.92].map(t => <Box key={t} {...brassFinish} position={onFlight(t, side * (flight.width / 2 - 0.125), 0.95)} size={[0.13, 0.07, 0.06]} />)}
        </group>
      })}
    </RigidBody>
    {hallwayFloors.map(({center: [x, z], floorY, height}) => <Lantern key={floorY} position={[x, floorY + height - 0.09, z]} />)}
  </StaticBatch>
}

/** the point `t` of the way along the flight from its head to its foot, `across` meters right of its center line and `height` meters over its grade */
function onFlight(t: number, across: number, height: number): Vec3 {
  return [flight.start[0] + across, flight.start[1] + (flight.end[1] - flight.start[1]) * t + height, flight.start[2] + (flight.end[2] - flight.start[2]) * t]
}
/** A brass lantern hanging from the ceiling with a glowing opal globe, its lamp just below it. */
function Lantern({position}: {position: Vec3}) {
  return <group position={position}>
    <mesh position-y={-0.03}><cylinderGeometry args={[0.16, 0.16, 0.04, 24]} /><meshStandardNodeMaterial {...brassFinish} /></mesh>
    <mesh position-y={-hallwayLampDrop / 2}><cylinderGeometry args={[0.012, 0.012, hallwayLampDrop - 0.1, 8]} /><meshStandardNodeMaterial {...brassFinish} /></mesh>
    <mesh position-y={-hallwayLampDrop + 0.07}><cylinderGeometry args={[0.1, 0.07, 0.05, 24]} /><meshStandardNodeMaterial {...brassFinish} /></mesh>
    <mesh position-y={-hallwayLampDrop - 0.05} scale={[1, 0.9, 1]}><sphereGeometry args={[0.13, 32, 16]} /><meshStandardNodeMaterial color={hsl.integer(89, 68, 94)} emissive={hsl.integer(83, 100, 91)} emissiveIntensity={1.3} roughness={0.3} /></mesh>
  </group>
}
