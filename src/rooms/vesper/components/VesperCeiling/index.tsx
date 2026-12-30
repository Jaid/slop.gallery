import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import winterGarden from '#src/lib/gallery/vesper/arcade.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

import fanlights from './fanlights.ts'
import {celadon, walnut} from './finishes.ts'

/**
 * The Vesper’s ceiling, an elliptical glasshouse on walnut arches with brass-lined knees, which lights the room from the sky instead of lamps.
 * Rendered inside the room’s group, at its middle.
 */
export default function VesperCeiling({size}: {size: readonly [number, number]}) {
  const geometry = useDisposable(useMemo(() => winterGarden(size), [size]))
  const plaster = useDisposable(useMemo(celadon, []))
  const timber = useDisposable(useMemo(walnut, []))
  const glass = useDisposable(useMemo(() => fanlights(isHeavy), []))
  return <group name='vesper-ceiling'>
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={geometry.collision} />
    </RigidBody>
    <mesh castShadow geometry={geometry.plaster} material={plaster} name='vesper-ceiling-plaster' receiveShadow />
    <mesh castShadow geometry={geometry.gilt} material={metal(metalFinishes.gold)} name='vesper-ceiling-gilding' receiveShadow />
    <mesh castShadow geometry={geometry.bridge} material={timber} name='vesper-arches' receiveShadow />
    <mesh castShadow geometry={geometry.bars} material={metal(metalFinishes.glazingBronze)} name='vesper-lantern-bars' />
    <mesh castShadow geometry={geometry.trim} material={metal(metalFinishes.balconyIron)} name='vesper-ceiling-inlays' receiveShadow />
    {/* The glass lets the sun through: only the framing and the arches cast shadows. */}
    <mesh castShadow={false} geometry={geometry.glass} material={glass} name='vesper-lantern-glass' />
  </group>
}
