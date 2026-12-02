import type {Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import SolarStairFlight, {stairCeiling} from '#component/SolarStairFlight'
import Box from '#src/components/Scene/primitives.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {floorThickness} from '#src/lib/gallery/floors.ts'
import {hallwayFlight, hallwayOrigin, hallwaySlabs, hallwaySoffit, upperFloorY} from '#src/lib/gallery/hallway.ts'
import ChevronOakMaterial from '#src/lib/materials/floors/ChevronOakMaterial.ts'
import slopGallery from '#src/worlds/gallery/index.ts'

const lid = hallwayFlight.headroom + 0.09 - hallwaySoffit
const lidY = hallwaySoffit + lid / 2
const lamps = slopGallery.room('hallway').lamps()
/** Beyond the turn in the stair, a lamplit papered passage. */
export default function HallwayRoom({stone}: {stone: Texture}) {
  const parquet = useDisposable(useMemo(() => new ChevronOakMaterial([hallwayOrigin[0], hallwayOrigin[2]], false), []))
  return <StaticBatch name='hallway-room'>
    <RigidBody colliders={false} type='fixed'>
      <SolarStairFlight flight={hallwayFlight} stone={stone} />
      {hallwaySlabs.map(({center: [x, z], size: [width, depth]}, i) => <group key={i} position={[x, upperFloorY, z]}>
        <CuboidCollider args={[width / 2, floorThickness / 2, depth / 2]} position={[0, -floorThickness / 2, 0]} />
        <Box material={parquet} position={[0, -floorThickness / 2, 0]} size={[width, floorThickness, depth]} />
        <CuboidCollider args={[width / 2, lid / 2, depth / 2]} position={[0, lidY, 0]} />
        <Box color={stairCeiling} position={[0, lidY, 0]} size={[width, lid, depth]} />
      </group>)}
    </RigidBody>
    {lamps.map(({id, position: [x, , z]}) => <group key={id} position={[x, upperFloorY + hallwaySoffit, z]}>
      <mesh position-y={-0.045}><cylinderGeometry args={[0.38, 0.34, 0.09, 24]} /><meshStandardNodeMaterial color={hsl.integer(69, 35, 40)} metalness={0.45} /></mesh>
      <mesh position-y={-0.09} scale={[0.29, 0.09, 0.29]}><sphereGeometry args={[1, 24, 12]} /><meshStandardNodeMaterial color={hsl.integer(83, 40, 90)} emissive={hsl.integer(80, 68, 91)} emissiveIntensity={1.2} /></mesh>
    </group>)}
  </StaticBatch>
}
