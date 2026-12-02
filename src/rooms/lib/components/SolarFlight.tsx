import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {StairBlock} from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import hsl from 'okhsl'

import Box from '#src/components/Scene/primitives.tsx'
import {solarStairRoofThickness} from '#src/lib/gallery/antechamber.ts'

export const solarFloorColor = hsl.integer(84, 22, 70)
export const solarCeilingColor = hsl.integer(88, 32, 85)
const brass = {
  color: hsl.integer(82, 54, 63),
  metalness: 0.62,
  roughness: 0.38,
}

/** An enclosed, axis-aligned Solar flight: stone steps, brass nosings and wall-mounted handrails. */
export default function SolarFlight({blocks, flight, stone}: {
  blocks: ReadonlyArray<StairBlock>
  flight: StairFlight
  stone: Texture
}) {
  const roof = flight.beam(flight.headroom, solarStairRoofThickness, flight.width)
  const along = (length: number, height: number, width: number): Vec3 => (flight.axis === 2 ? [width, height, length] : [length, height, width])
  return <RigidBody colliders={false} type='fixed'>
    {blocks.map(({axis = 0, direction, position, size, top, tread}, index) => {
      const nosing: Vec3 = [position[0], top, position[2]]
      nosing[axis] += direction * (size[axis] / 2 - 0.042)
      return <group key={index}>
        <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} position={position} />
        <Box color={solarFloorColor} map={stone} name={`${flight.room}-stair-block`} position={position} size={size} />
        {tread && <Box {...brass} position={nosing} size={along(0.02, 0.004, flight.width - 0.34)} />}
      </group>
    })}
    <CuboidCollider args={[roof.size[0] / 2, roof.size[1] / 2, roof.size[2] / 2]} position={roof.position} rotation={roof.rotation} />
    <Box {...roof} color={solarCeilingColor} name={`${flight.room}-stair-ceiling`} />
    {[-1, 1].map(side => {
      const rail = flight.beam(0.98, 0.075, 0.09, side * (flight.width / 2 - 0.19))
      const [dx, dz] = flight.heading
      const across = side * (flight.width / 2 - 0.125)
      return <group key={side}>
        <CuboidCollider args={[rail.size[0] / 2, rail.size[1] / 2, rail.size[2] / 2]} position={rail.position} rotation={rail.rotation} />
        <Box {...rail} {...brass} />
        {[0.08, 0.36, 0.64, 0.92].map(t => <Box key={t} {...brass} position={[flight.start[0] + dx * t * flight.length - dz * across, flight.start[1] + flight.grade * t * flight.length + 0.95, flight.start[2] + dz * t * flight.length + dx * across]} size={along(0.06, 0.07, 0.13)} />)}
      </group>
    })}
  </RigidBody>
}
