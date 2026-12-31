import {ConvexHullCollider, CuboidCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {baseboardCapFront} from '#src/lib/gallery/architectureDimensions.ts'
import {hallwayFloors} from '#src/lib/gallery/hallway.ts'

import chestOfDrawers from './chestOfDrawers.ts'

const {center: [x, z], floorY, size: [, depth]} = hallwayFloors.alcove
/** where the baseboard of the alcove’s back wall ends, with a finger’s breadth to spare */
const back = z + depth / 2 - baseboardCapFront - 0.01

/** The chest of drawers in the alcove off the crossing, whose top holds whatever is put on it. */
export default function Dresser() {
  const {boxes, hulls, meshes, top} = useDisposable(useMemo(chestOfDrawers, []))
  return <group name='hallway-dresser' position={[x, floorY, back]} rotation-y={Math.PI}>
    <RigidBody colliders={false} friction={0.85} name='hallway-dresser' type='fixed'>
      {boxes.map(({half, position}, i) => <CuboidCollider key={i} args={half} position={position} />)}
      {hulls.map((points, i) => <ConvexHullCollider key={i} args={[points]} />)}
      <TrimeshCollider args={top} />
    </RigidBody>
    {/* The fittings draw before the wood, and the wood before the wallpaper and the floor it hides. */}
    {meshes.map(({geometry, material}, i) => <mesh key={material.uuid} castShadow geometry={geometry} material={material} receiveShadow renderOrder={i - meshes.length} />)}
  </group>
}
