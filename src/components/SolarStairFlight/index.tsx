import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {StairBlock} from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import Branch from 'branch-component'
import hsl from 'okhsl'

import OpenBox from '#src/components/Scene/OpenBox.tsx'
import Box from '#src/components/Scene/primitives.tsx'
import SolidBox from '#src/components/Scene/SolidBox.tsx'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import Ceiling from './ceiling/index.tsx'
import Handrails from './Handrails.tsx'

export const stairStone = hsl.integer(84, 22, 70)
export const stairCeiling = hsl.integer(88, 32, 85)
export const stairRoofThickness = 0.18

/** One of the straight stone flights from the solar hall and up from its landing, with brass nosings on its treads, wall-mounted handrails and a raking ceiling. In world coordinates. */
export default function SolarStairFlight({flight, blocks = flight.blocks, carpeted = false, stone}: {
  blocks?: ReadonlyArray<StairBlock>
  /** whether a carpet covers it, which its room draws, so its treads stay open and without nosings */
  carpeted?: boolean
  flight: StairFlight
  stone: Texture
}) {
  const {headroom, width} = flight
  const Block = carpeted ? OpenBox : SolidBox
  const acrossFlight = (along: number, height: number, across: number): Vec3 => (flight.axis === 2 ? [across, height, along] : [along, height, across])
  return <RigidBody colliders={false} type='fixed'>
    {blocks.map(({axis = 0, direction, position, size, top, tread}, i) => <group key={i}>
      <Block color={stairStone} map={stone} name={`${flight.room}-stair-block`} position={position} size={size} />
      {tread && !carpeted && <Box material={metal(metalFinishes.brass)} position={axis === 0 ? [position[0] + direction * (size[0] / 2 - 0.042), top, position[2]] : [position[0], top, position[2] + direction * (size[2] / 2 - 0.042)]} size={acrossFlight(0.02, 0.004, width - 0.34)} />}
    </group>)}
    <SolidBox {...flight.beam(headroom, stairRoofThickness, width)} color={stairCeiling} />
    <Branch if={flight.room === 'antechamber'}><Ceiling solar={flight} /></Branch>
    <Handrails flight={flight} />
  </RigidBody>
}
