import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import FloorSlab from '#component/FloorSlab'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import PendantLamps from '#component/PendantLamps'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {corridorHallDeck} from '#src/lib/gallery/corridor.ts'
import {corridorHall, corridorHallLanterns} from '#src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '#src/lib/gallery/CorridorHallGeometry.ts'
import MicaLanternBody from '#src/lib/gallery/pendants/MicaLanternBody.ts'

import CorridorHallMaterials from './CorridorHallMaterials.ts'

const lantern = new MicaLanternBody
const amber = {
  color: 0xE9_B6_73,
  emissive: 0xF3_A7_5D,
  emissiveIntensity: 2,
} as const

/** The finished lining of the straight run. CoveredPassage still supplies the slab colliders. */
export default function CorridorHall() {
  const hall = useDisposable(useMemo(() => new CorridorHallGeometry, []))
  const materials = useDisposable(useMemo(() => new CorridorHallMaterials, []))
  const collision = useMemo(() => hall.collisionParts.map(colliderGeometry), [hall])
  return <group name='corridor-hall'>
    <RigidBody colliders={false} type='fixed'>
      {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
      <mesh castShadow geometry={hall.shell} material={materials.vault} name='cedar-staves' receiveShadow />
      <mesh castShadow geometry={hall.dado} material={materials.dado} name='oak-dado' receiveShadow />
      <mesh castShadow geometry={hall.ribs} material={materials.oak} name='bent-oak-ribs' receiveShadow />
      <mesh castShadow geometry={hall.joinery} material={materials.oak} name='casing-and-moldings' receiveShadow />
      <mesh geometry={hall.pins} material={materials.pins} name='joinery-pins' receiveShadow />
    </RigidBody>
    <FloorSlab bottom={corridorHall.floorY - 0.24} depth={0.24} material={materials.floor} name='inlaid-oak-deck' polygon={corridorHallDeck} />
    <StaticBatch name='corridor-hall-fixtures'>
      <PendantLamps body={lantern} glow={amber} mounts={corridorHallLanterns} name='corridor-hall-pendants' />
    </StaticBatch>
  </group>
}
