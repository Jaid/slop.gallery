import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {stairBlocks, stairRailGeometry, stairRoofs, stairTurn} from '#src/lib/gallery/staircase.ts'

import meridian, {skirting} from './meridian.ts'

/** The stairway from the Antechamber down to Moonfall, see {@link meridian}. */
export default function GalleryStairs() {
  const turn = useMemo(collisions, [])
  const {meshes} = useDisposable(useMemo(() => {
    const built = meridian().map(batch => batch.build())
    return {
      meshes: built,
      dispose() {
        for (const {geometry, material} of built) {
          geometry.dispose()
          material.dispose()
        }
      },
    }
  }, []))
  // Moonfall’s fence and walls take in the stairway, so Moonfall owns its steps too.
  return <StaticBatch name='moonfall-stairway' userData={{room: 'moonfall'}}>
    {meshes.map(({material, geometry}) => <mesh key={geometry.uuid} castShadow geometry={geometry} material={material} name={material.name} receiveShadow />)}
    <RigidBody colliders={false} type='fixed'>
      {stairBlocks.map(({position, size}, i) => <CuboidCollider key={i} args={[size[0] / 2, size[1] / 2, size[2] / 2]} name={`stair-block-${i}`} position={position} />)}
      {turn.map(([name, args]) => <MeshSurfaceCollider key={name} args={args} name={`stairway-${name}`} />)}
      {stairRoofs.map(({position, rotation, size}, i) => <CuboidCollider key={i} args={[size[0] / 2, size[1] / 2, size[2] / 2]} name='stairway-ceiling' position={position} rotation={rotation} />)}
    </RigidBody>
  </StaticBatch>
}

/** what the stairway collides as, which is plainer than what it shows */
function collisions() {
  const parts = {
    landing: stairTurn.floorGeometry(),
    ceiling: stairTurn.roofGeometry(),
    'handrail-inner': stairRailGeometry('inner'),
    'handrail-outer': stairRailGeometry('outer'),
    skirting: skirting(),
  }
  return Object.entries(parts).map(([name, geometry]) => {
    const collision = colliderGeometry(geometry)
    geometry.dispose()
    return [name, collision] as const
  })
}
