import type {FloorPolygon} from '#src/lib/gallery/floorPolygons.ts'
import type FloorHollow from '#src/lib/gallery/passages/FloorHollow.ts'
import type Passage from '#src/lib/gallery/passages/Passage.ts'
import type PassageTransition from '#src/lib/gallery/passages/PassageTransition.ts'
import type {PendantMount} from '#src/lib/gallery/pendants/CeilingProbe.ts'
import type {ReactElement} from 'react'
import type {Material} from 'three/webgpu'

import {ConvexHullCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import FloorSlab from '#component/FloorSlab'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import PendantLamps from '#component/PendantLamps'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {slabHulls} from '#src/lib/gallery/floorPolygons.ts'
import VaultGeometry from '#src/lib/gallery/passages/VaultGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

const {curveDetail} = graphicsProfile
/** how thick the slabs under a passage’s floor and over its ceiling are */
const slabDepth = 0.24
const unlit: ReadonlyArray<PendantMount> = []
export default function CoveredPassage({passage, material, mounts = unlit, paving: pavingOverride, pavingMaterial = material, lining, hollow, transition}: {
  /** a hollow its paving has sunk into */
  hollow?: FloorHollow
  /** a fitted lining and its colliders inside the fixed body, in place of the barrel vault */
  lining?: ReactElement
  material: Material
  /** the lanterns hanging in the passage; omit for an unlit passage */
  mounts?: ReadonlyArray<PendantMount>
  passage: Passage
  /** the floor laid in its paving material when other floors cover the rest; collision still uses the full passage floors */
  paving?: ReadonlyArray<FloorPolygon>
  /** what the paving is laid with instead of the passage’s material */
  pavingMaterial?: ((polygon: FloorPolygon) => Material) | Material
  /** a stone passage’s timber end, rendered separately; the paving and vault ribs stop where it begins */
  transition?: PassageTransition
}) {
  const floors = hollow ? passage.floors.flatMap(floor => hollow.cut(floor)) : passage.floors
  const paving = pavingOverride ?? transition?.stoneFloors ?? floors
  // A timber lining’s crown is the ceiling along its spans; a slab there would share its plane. Only the open elbows show the slab.
  const ceilings = lining ? passage.junctions : passage.floors
  const crown = passage.floorY + passage.height
  return <group name={passage.name}>
    <RigidBody colliders={false} type='fixed'>
      {floors.flatMap(floor => slabHulls(floor, passage.floorY - slabDepth, passage.floorY)).map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
      {passage.floors.flatMap(floor => slabHulls(floor, crown, crown + slabDepth)).map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
      {ceilings.map((ceiling, i) => <FloorSlab key={i} bottom={crown} depth={slabDepth} material={material} polygon={ceiling} />)}
      {paving.map((floor, i) => <FloorSlab key={i} bottom={passage.floorY - slabDepth} depth={slabDepth} material={typeof pavingMaterial === 'function' ? pavingMaterial(floor) : pavingMaterial} polygon={floor} />)}
      <Branch if={hollow}><SunkenPaving hollow={hollow!} material={material} /></Branch>
      {lining ?? <Vault material={material} passage={passage} ribFreeEnd={transition?.length} />}
    </RigidBody>
    <Branch if={mounts.length > 0}><PendantLamps body={passageLantern} glow={passageLanternGlow} mounts={mounts} name={`${passage.name}-pendants`} /></Branch>
  </group>
}

/** Collision and pendant placement use the base vault even when the visible curve is finer. */
function Vault({material, passage, ribFreeEnd}: {
  material: Material
  passage: Passage
  ribFreeEnd?: number
}) {
  const base = useDisposable(useMemo(() => new VaultGeometry(passage, ribFreeEnd), [passage, ribFreeEnd]))
  const vault = useDisposable(useMemo(() => (curveDetail > 1 ? new VaultGeometry(passage, ribFreeEnd, curveDetail) : undefined), [passage, ribFreeEnd])) ?? base
  const collision = useMemo(() => [base.shell, base.ribs].filter(part => part.hasAttribute('position')).map(colliderGeometry), [base])
  return <>
    {collision.map((args, i) => <TrimeshCollider key={i} args={args} />)}
    <mesh castShadow geometry={vault.shell} material={material} name='castle-barrel-vault' receiveShadow />
    <Branch if={vault.ribs.hasAttribute('position')}><mesh castShadow geometry={vault.ribs} material={material} name='castle-vault-ribs' receiveShadow /></Branch>
  </>
}
/** The paving sunk into a hollow in a passage’s floor, welded, so orbs roll on across it instead of catching on its facets’ edges. */
function SunkenPaving({hollow, material}: {
  hollow: FloorHollow
  material: Material
}) {
  const geometry = useDisposable(useMemo(() => hollow.geometry(), [hollow]))
  const collision = useMemo(() => colliderGeometry(geometry), [geometry])
  return <>
    <MeshSurfaceCollider args={collision} />
    <mesh geometry={geometry} material={material} name='castle-hollow' receiveShadow />
  </>
}
