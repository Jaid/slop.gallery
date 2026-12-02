import type {Material} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'

import BalconyIronwork from './BalconyIronwork.ts'
import BalconyMasonry from './BalconyMasonry.ts'
import BalconyPavingMaterial from './BalconyPavingMaterial.ts'

const {floorY, soffitY, slabs} = lobbyBalcony
const thickness = floorY - soffitY

/** The entire balcony in five draws. In world coordinates like the Hallway at its threshold. */
export default function LobbyBalcony({stone}: {stone: Material}) {
  const paving = useDisposable(useMemo(() => new BalconyPavingMaterial, []))
  const masonry = useDisposable(useMemo(() => new BalconyMasonry, []))
  const rail = useDisposable(useMemo(() => new BalconyIronwork, []))
  const collision = useMemo(() => [masonry.carving, rail.iron, rail.bronze].map(colliderGeometry), [masonry, rail])
  return <RigidBody colliders={false} name='lobby-balcony' type='fixed'>
    {slabs.map(({center: [x, z], size: [w, d]}, i) => <CuboidCollider key={i} args={[w / 2, thickness / 2, d / 2]} position={[x, floorY - thickness / 2, z]} />)}
    {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
    <mesh castShadow geometry={masonry.deck} material={paving} name='balcony-deck' receiveShadow />
    <mesh castShadow geometry={masonry.carving} material={stone} name='balcony-masonry' receiveShadow />
    <mesh castShadow geometry={masonry.fillets} name='balcony-panel-beads' receiveShadow><meshStandardNodeMaterial color={hsl.integer(159, 16, 81)} roughness={0.79} /></mesh>
    <mesh castShadow geometry={rail.iron} name='balcony-fanlights' receiveShadow><meshStandardNodeMaterial color={hsl.integer(168, 17, 25)} metalness={0.48} roughness={0.49} /></mesh>
    <mesh castShadow geometry={rail.bronze} name='balcony-handrail' receiveShadow><meshStandardNodeMaterial color={hsl.integer(71, 48, 61)} metalness={0.62} roughness={0.35} /></mesh>
  </RigidBody>
}
