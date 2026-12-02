import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import lobby from '#src/lib/gallery/lobby.ts'
import LobbyBalconyGeometry from '#src/lib/gallery/LobbyBalconyGeometry.ts'
import LimestoneMaterial from '#src/lib/materials/LimestoneMaterial.ts'
import TravertineFloorMaterial from '#src/lib/materials/travertine/TravertineFloorMaterial.ts'

const metal = hsl.integer(68, 23, 27)
const rail = hsl.integer(67, 45, 50)

export default function Balcony() {
  const geometry = useDisposable(useMemo(() => new LobbyBalconyGeometry, []))
  const limestone = useDisposable(useMemo(() => new LimestoneMaterial, []))
  const floor = useDisposable(useMemo(() => new TravertineFloorMaterial({
    origin: [-lobby.width / 2, lobby.northZ],
    tile: 1.6,
    reflections: false,
    seed: 1,
  }), []))
  return <group name='lobby-balcony'>
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={geometry.deckCollision} />
      <MeshSurfaceCollider args={geometry.guardCollision} />
    </RigidBody>
    <mesh castShadow geometry={geometry.deck} material={[limestone, floor]} name='lobby-balcony-deck' receiveShadow />
    <mesh castShadow geometry={geometry.trim} material={limestone} name='lobby-balcony-stonework' receiveShadow />
    <mesh castShadow geometry={geometry.ironwork} name='lobby-balcony-balusters' receiveShadow><meshStandardNodeMaterial color={metal} metalness={0.66} roughness={0.52} /></mesh>
    <mesh castShadow geometry={geometry.railCap} name='lobby-balcony-handrail' receiveShadow><meshStandardNodeMaterial color={rail} metalness={0.59} roughness={0.34} /></mesh>
  </group>
}
