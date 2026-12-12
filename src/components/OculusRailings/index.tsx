import type RailingPath from '#src/lib/gallery/railings/RailingPath.ts'

import {CapsuleCollider, CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import OculusBalconyRailing from '#src/lib/gallery/railings/OculusBalconyRailing.ts'
import OculusRailing from '#src/lib/gallery/railings/OculusRailing.ts'
import OculusSwitchbackRailing from '#src/lib/gallery/railings/OculusSwitchbackRailing.ts'
import PolylineTubeGeometry from '#src/lib/gallery/railings/PolylineTubeGeometry.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

export default function OculusRailings() {
  const paths = useMemo(() => [new OculusRailing('west'), new OculusRailing('south'), new OculusRailing('east'), new OculusSwitchbackRailing('west'), new OculusSwitchbackRailing('east'), new OculusBalconyRailing], [])
  return paths.map((path, i) => <Railing key={i} path={path} />)
}

function Railing({path}: {path: RailingPath}) {
  const handrail = useDisposable(useMemo(() => new PolylineTubeGeometry(path.points, path.radius, 12), [path]))
  return <RigidBody colliders={false} type='fixed'><StaticBatch name='oculus-railing'>
    <mesh castShadow geometry={handrail} material={metal(metalFinishes.steel)} name='oculus-continuous-handrail' receiveShadow />
    {path.segments.map((segment, i) => <CapsuleCollider key={i} args={[segment.halfLength, path.radius]} position={segment.position} quaternion={segment.rotation} />)}
    {path.posts.map((post, i) => <group key={i} position={post.position}>
      <CuboidCollider args={[path.postRadius, post.height / 2, path.postRadius]} />
      <mesh castShadow material={metal(metalFinishes.steel)} name='oculus-railing-post' receiveShadow><cylinderGeometry args={[path.postRadius, path.postRadius, post.height, 12]} /></mesh>
    </group>)}
    {[0, 1].map(t => <mesh key={t} castShadow material={metal(metalFinishes.steel)} name='oculus-handrail-end-cap' position={path.getPoint(t)} receiveShadow><sphereGeometry args={[path.radius, 12, 8]} /></mesh>)}
  </StaticBatch></RigidBody>
}
