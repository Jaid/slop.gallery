import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import FloorSlab from '#component/FloorSlab'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import {passageSlabDepth} from '#component/PassageSlabs'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import corridor, {soundingPaving} from '#src/lib/gallery/corridor.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import useArtworkTexture from '#src/lib/useArtworkTexture.ts'
import useLoadingCanvasTexture from '#src/lib/useLoadingCanvasTexture.ts'

import {mosaicFinish, vaultFinish, wallFinish} from '../../soundingHall/finishes.ts'
import {instruments} from '../../soundingHall/instruments.ts'
import plates from '../../soundingHall/plates.jxl' with {distance: '2', format: 'jxl'}
import SoundingHallGeometry from '../../soundingHall/SoundingHallGeometry.ts'

export default function SoundingLine() {
  const hall = useDisposable(useMemo(() => new SoundingHallGeometry, []))
  const collisions = useMemo(() => hall.parts.map(colliderGeometry), [hall])
  const {texture: pictures} = useArtworkTexture(plates)
  const dials = useLoadingCanvasTexture('sounding-line-dials', instruments)
  const walls = useDisposable(useMemo(wallFinish, []))
  const vault = useDisposable(useMemo(vaultFinish, []))
  const floor = useDisposable(useMemo(mosaicFinish, []))
  const iron = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial({
    color: 0x34_61_5A,
    metalness: 0.44,
    roughness: 0.33,
  })), []))
  const brass = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial({
    color: 0xD5_A4_5F,
    metalness: 0.63,
    roughness: 0.31,
  })), []))
  return <group name='sounding-line'>
    <RigidBody colliders={false} type='fixed'>
      {collisions.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
      <mesh castShadow geometry={hall.walls} material={walls} name='glazed-tile-walls' receiveShadow />
      <mesh castShadow geometry={hall.vault} material={vault} name='leaded-shell-vault' receiveShadow />
      <mesh castShadow geometry={hall.iron} material={iron} name='pierced-ironwork' receiveShadow />
      <mesh castShadow geometry={hall.brass} material={brass} name='sounding-line-brass' receiveShadow />
      <mesh geometry={hall.plates} name='bathymetric-plates'><meshBasicNodeMaterial color={pictures ? 0xF6_E9_D8 : 0x29_4E_53} map={pictures} /></mesh>
      <mesh geometry={hall.dials} name='depth-recorders'><meshBasicNodeMaterial color={0xD8_D1_B3} map={dials} /></mesh>
    </RigidBody>
    {/* The continuous passage slab collides beneath both the wood and the tesserae. */}
    <FloorSlab bottom={corridor.floorY - passageSlabDepth} depth={passageSlabDepth} material={floor} name='compass-mosaic' polygon={soundingPaving} />
  </group>
}
