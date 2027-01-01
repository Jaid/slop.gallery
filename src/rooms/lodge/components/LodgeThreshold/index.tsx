import {ConvexHullCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {corridorPassage, lodgeThreshold, lodgeThresholdSaddle} from '#src/lib/gallery/corridor.ts'
import SaddleGeometry from '#src/lib/gallery/passages/SaddleGeometry.ts'
import {lodgeFloor} from '#src/lib/materials/lodge/lodgeFloor.ts'
import passageOak from '#src/lib/materials/passageOak.ts'

/** how thick the threshold’s planks are */
const thickness = 0.24

/** The Lodge’s plank floor, continued over its threshold in the corridor’s doorway, which ends in a raised saddle where it meets the corridor’s boards. */
export default function LodgeThreshold() {
  const saddle = useDisposable(useMemo(() => SaddleGeometry.across(lodgeThresholdSaddle, corridorPassage.floorY), []))
  return <group name='lodge-threshold'>
    <mesh castShadow material={lodgeFloor()} name='lodge-threshold' position={[lodgeThreshold.center[0], corridorPassage.floorY - thickness / 2, lodgeThreshold.center[1]]} receiveShadow>
      <boxGeometry args={[lodgeThreshold.size[0], thickness, lodgeThreshold.size[1]]} />
    </mesh>
    <RigidBody colliders={false} type='fixed'>
      <ConvexHullCollider args={[saddle.getAttribute('position').array]} />
      <mesh castShadow geometry={saddle} material={passageOak()} name='lodge-threshold-saddle' receiveShadow />
    </RigidBody>
  </group>
}
