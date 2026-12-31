import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {StairBlock} from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import Branch from 'branch-component'
import hsl from 'okhsl'

import OpenBox from '#src/components/Scene/OpenBox.tsx'
import SolidBox from '#src/components/Scene/SolidBox.tsx'

import Ceiling from './ceiling/index.tsx'
import Handrails from './Handrails.tsx'

export const stairStone = hsl.integer(84, 22, 70)
export const stairCeiling = hsl.integer(88, 32, 85)
export const stairRoofThickness = 0.18

/** One of the straight stone flights from the solar hall and up from its landing, with wall-mounted handrails and a raking ceiling. Its treads stay open for the carpet, see `Broadloom`. In world coordinates. */
export default function SolarStairFlight({flight, blocks = flight.blocks, stone}: {
  blocks?: ReadonlyArray<StairBlock>
  flight: StairFlight
  stone: Texture
}) {
  const {headroom, width} = flight
  return <RigidBody colliders={false} type='fixed'>
    {blocks.map(({position, size}, i) => <OpenBox key={i} color={stairStone} map={stone} name={`${flight.room}-stair-block`} position={position} size={size} />)}
    <SolidBox {...flight.beam(headroom, stairRoofThickness, width)} color={stairCeiling} />
    <Branch if={flight.room === 'antechamber'}><Ceiling solar={flight} /></Branch>
    <Handrails flight={flight} />
  </RigidBody>
}
