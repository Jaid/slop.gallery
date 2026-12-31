import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'

import {CapsuleCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import daisyChain from './daisyChain.ts'
import {fitRails} from './Rail.ts'

/** The pair of handrails up a flight, see {@link daisyChain}. */
export default function Handrails({flight}: {flight: StairFlight}) {
  const {capsules, meshes} = useDisposable(useMemo(() => fitRails(flight, daisyChain), [flight]))
  return <group position={flight.start} rotation-y={flight.yaw}>
    <group position-y={0.98} rotation-z={Math.atan(flight.grade)}>
      {meshes.map(({geometry, material}) => <mesh key={material.uuid} castShadow geometry={geometry} material={material} receiveShadow />)}
      {capsules.map(({half, position, quaternion, radius}, i) => <CapsuleCollider key={i} args={[half, radius]} position={position} quaternion={quaternion} />)}
    </group>
  </group>
}
