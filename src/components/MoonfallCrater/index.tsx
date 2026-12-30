import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {moonfallCrater} from '#src/lib/gallery/moonfall/config.ts'
import CraterGeometry from '#src/lib/gallery/moonfall/CraterGeometry.ts'
import {fencePosts, fenceShape} from '#src/lib/gallery/moonfall/fence.ts'
import {moonfallRope, moonfallTheme} from '#src/lib/gallery/moonfall/palette.ts'
import StanchionRingGeometry from '#src/lib/gallery/railings/StanchionRingGeometry.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import CraterMaterial from '#src/lib/materials/CraterMaterial.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import VelvetRopeMaterial from '#src/lib/materials/VelvetRopeMaterial.ts'

import bronzeDeck from './bronzeDeck.ts'
import {brokenRim} from './rim.ts'

export default function MoonfallCrater() {
  const geometry = useDisposable(useMemo(() => new CraterGeometry, []))
  const fence = useDisposable(useMemo(() => {
    const posts = fencePosts(environmentSeed)
    return new StanchionRingGeometry(moonfallCrater.fenceRadius, posts, fenceShape(posts))
  }, []))
  const rock = useDisposable(useMemo(() => new CraterMaterial({rock: true}), []))
  const terrain = useDisposable(useMemo(() => new CraterMaterial({lava: moonfallTheme.lava}), []))
  const velvet = useDisposable(useMemo(() => new VelvetRopeMaterial(moonfallRope(environmentSeed)), []))
  const surface = useDisposable(useMemo(() => brokenRim(geometry), [geometry]))
  // The lip’s flakes stand out up to 10 cm where only thrown things get, so those collide with them as they are.
  const collision = useMemo(() => [surface.floor, surface.terrain, geometry.rocks, ...fence.collision].map(colliderGeometry), [fence, geometry, surface])
  const deck = useDisposable(useMemo(bronzeDeck, []))
  return <group name='moonfall-impact-crater'>
    <RigidBody colliders={false} type='fixed'>
      {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
      <mesh castShadow geometry={surface.floor} material={deck} name='moonfall-floor' receiveShadow />
      <mesh castShadow geometry={surface.terrain} material={terrain} name='moonfall-crater-terrain' receiveShadow />
      <mesh castShadow geometry={geometry.rocks} material={rock} name='moonfall-impact-ejecta' receiveShadow />
      <mesh castShadow geometry={fence.posts} material={metal(metalFinishes.gold)} name='moonfall-crater-stanchions' receiveShadow />
      <mesh castShadow geometry={fence.rope} material={velvet} name='moonfall-crater-rope' receiveShadow />
    </RigidBody>
  </group>
}
