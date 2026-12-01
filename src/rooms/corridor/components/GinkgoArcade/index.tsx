import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import FloorSlab from '#component/FloorSlab'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import PendantLamps from '#component/PendantLamps'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {passageSlabDepth} from '#src/lib/gallery/architectureDimensions.ts'
import {arcadePaving, corridorArcade} from '#src/lib/gallery/corridor.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import ArcadeGeometry from '../../arcade/ArcadeGeometry.ts'
import ArcadeMaterials from '../../arcade/ArcadeMaterials.ts'
import SeedLamp from '../../arcade/SeedLamp.ts'

const seed = new SeedLamp
const opal = {
  color: hsl.integer(86, 62, 89),
  emissive: hsl.integer(82, 82, 82),
  emissiveIntensity: 1.65,
}

export default function GinkgoArcade() {
  const geometry = useDisposable(useMemo(() => new ArcadeGeometry, []))
  const materials = useDisposable(useMemo(() => new ArcadeMaterials(graphicsProfile.surfaceAnisotropy), []))
  const surfaces = useMemo(() => (Object.keys(geometry.parts) as Array<keyof ArcadeGeometry['parts']>).map(name => {
    const mesh = geometry.parts[name]
    return {
      name,
      mesh,
      collider: colliderGeometry(mesh),
    }
  }), [geometry])
  return <group name='ginkgo-arcade'>
    {/* CoveredPassage owns the full path’s floor and roof colliders. Only the finish of this slab changes. */}
    <FloorSlab bottom={corridorArcade.floor - passageSlabDepth} depth={passageSlabDepth} material={materials.floor} name='inlaid-stone-pavement' polygon={arcadePaving} />
    <RigidBody colliders={false} type='fixed'>
      {surfaces.map(({name, mesh, collider}) => <group key={name}>
        <MeshSurfaceCollider args={collider} />
        <mesh castShadow geometry={mesh} material={materials[name]} name={`arcade-${name}`} receiveShadow />
      </group>)}
    </RigidBody>
    <PendantLamps body={seed} glow={opal} mounts={corridorArcade.mounts} name='arcade-pendants' />
  </group>
}
