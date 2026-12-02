import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {StairBlock} from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import Branch from 'branch-component'
import hsl from 'okhsl'

import Box from '#src/components/Scene/primitives.tsx'
import {solarStairRoofThickness} from '#src/lib/gallery/antechamber.ts'

const brassFinish = {
  color: hsl.integer(82, 54, 63),
  metalness: 0.62,
  roughness: 0.38,
}
export const solarStairStone = hsl.integer(84, 22, 70)
export const solarStairCeiling = hsl.integer(88, 32, 85)

/** The Antechamber’s two ascending flights have the same brass nosings, stone treads and sloping roof. */
export default function SolarStairFlight({flight, stone, blocks = flight.blocks}: {
  blocks?: ReadonlyArray<StairBlock>
  flight: StairFlight
  stone: Texture
}) {
  const roof = flight.beam(flight.headroom, solarStairRoofThickness, flight.width)
  /** The point `t` of the way along the flight from its head to its foot, `across` meters right of its center line and `height` meters over its grade. */
  function onFlight(t: number, across: number, height: number): Vec3 {
    const [hx, hz] = flight.heading
    return [flight.start[0] + hx * t * flight.length - hz * across, flight.start[1] + (flight.end[1] - flight.start[1]) * t + height, flight.start[2] + hz * t * flight.length + hx * across]
  }
  /** the size of a box `along` meters long along the flight and `across` meters across it */
  const alongFlight = (along: number, height: number, across: number): Vec3 => (flight.axis === 2 ? [across, height, along] : [along, height, across])
  return <RigidBody colliders={false} type='fixed'>
    {blocks.map(({axis = 0, direction, position, size, top, tread}, i) => <group key={i}>
      <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} position={position} />
      <Box color={solarStairStone} map={stone} name={`${flight.room}-stair-block`} position={position} size={size} />
      {/* A brass strip along the nosing of every tread, the edge toward the foot of the flight. */}
      <Branch if={tread}><Box {...brassFinish} position={axis === 0 ? [position[0] + direction * (size[0] / 2 - 0.042), top, position[2]] : [position[0], top, position[2] + direction * (size[2] / 2 - 0.042)]} size={alongFlight(0.02, 0.004, flight.width - 0.34)} /></Branch>
    </group>)}
    <CuboidCollider args={[roof.size[0] / 2, roof.size[1] / 2, roof.size[2] / 2]} position={roof.position} rotation={roof.rotation} />
    <Box {...roof} color={solarStairCeiling} />
    {[-1, 1].map(side => {
      const rail = flight.beam(0.98, 0.075, 0.09, side * (flight.width / 2 - 0.19))
      return <group key={side}>
        <CuboidCollider args={[rail.size[0] / 2, rail.size[1] / 2, rail.size[2] / 2]} position={rail.position} rotation={rail.rotation} />
        <Box {...rail} {...brassFinish} />
        {/* Brackets from the rail back to its wall. */}
        {[0.08, 0.36, 0.64, 0.92].map(t => <Box key={t} {...brassFinish} position={onFlight(t, side * (flight.width / 2 - 0.125), 0.95)} size={alongFlight(0.06, 0.07, 0.13)} />)}
      </group>
    })}
  </RigidBody>
}
