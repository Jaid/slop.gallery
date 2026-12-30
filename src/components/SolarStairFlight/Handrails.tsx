import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Material} from 'three/webgpu'

import {CapsuleCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import WoodMaterial from 'wood-materials'

import crook from './crook.ts'
import {fitRails} from './Rail.ts'

/** Wood whose grain follows an axis of its mesh keeps out of the room’s `StaticBatch` by a render hook of its own, as merging would lay the grain along the room instead of the rail. */
const alone = {
  onBeforeRender() {},
}
const drawing = (material: Material) => (material instanceof WoodMaterial ? alone : {})

/** The pair of handrails up a flight, see {@link crook}. */
export default function Handrails({flight}: {flight: StairFlight}) {
  const {capsules, meshes} = useDisposable(useMemo(() => fitRails(flight, crook), [flight]))
  return <group position={flight.start} rotation-y={flight.yaw}>
    <group position-y={0.98} rotation-z={Math.atan(flight.grade)}>
      {meshes.map(({geometry, material}) => <mesh key={material.uuid} castShadow geometry={geometry} material={material} receiveShadow {...drawing(material)} />)}
      {capsules.map(({half, position, quaternion, radius}, i) => <CapsuleCollider key={i} args={[half, radius]} position={position} quaternion={quaternion} />)}
    </group>
  </group>
}
