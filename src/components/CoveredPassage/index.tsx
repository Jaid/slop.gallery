import type {FloorPolygon} from '#src/lib/gallery/floorPolygons.ts'
import type FloorHollow from '#src/lib/gallery/passages/FloorHollow.ts'
import type Passage from '#src/lib/gallery/passages/Passage.ts'
import type PassageTransition from '#src/lib/gallery/passages/PassageTransition.ts'
import type {PendantMount} from '#src/lib/gallery/pendants/CeilingProbe.ts'
import type {Material} from 'three/webgpu'

import {ConvexHullCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import FloorSlab from '#component/FloorSlab'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import PendantLamps from '#component/PendantLamps'
import TimberFrame from '#component/TimberFrame'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {slabHulls} from '#src/lib/gallery/floorPolygons.ts'
import {floorThickness} from '#src/lib/gallery/floors.ts'
import TimberGeometry from '#src/lib/gallery/passages/TimberGeometry.ts'
import VaultGeometry from '#src/lib/gallery/passages/VaultGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

const {curveDetail} = graphicsProfile
/** The load-bearing slabs of a level passage, independently of its finish and of any decorative ceiling below the crown. */
export function PassageSlabColliders({passage, floors = passage.floors}: {
  floors?: ReadonlyArray<FloorPolygon>
  passage: Passage
}) {
  const crown = passage.floorY + passage.height
  return <>
    {floors.flatMap(floor => slabHulls(floor, passage.floorY - floorThickness, passage.floorY)).map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
    {passage.floors.flatMap(floor => slabHulls(floor, crown, crown + floorThickness)).map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
  </>
}
const unlit: ReadonlyArray<PendantMount> = []
export default function CoveredPassage({passage, material, mounts = unlit, paving: pavingOverride, pavingMaterial = material, timber, hollow, transition}: {
  /** a hollow its paving has sunk into */
  hollow?: FloorHollow
  material: Material
  /** the lanterns hanging in the passage; omit for an unlit passage */
  mounts?: ReadonlyArray<PendantMount>
  passage: Passage
  /** the floor laid in its paving material when other floors cover the rest; collision still uses the full passage floors */
  paving?: ReadonlyArray<FloorPolygon>
  /** what the paving is laid with instead of the passage’s material */
  pavingMaterial?: Material
  timber?: Material
  /** a stone passage’s timber end, rendered separately; the paving and vault ribs stop where it begins */
  transition?: PassageTransition
}) {
  const geometry = useDisposable(useMemo(() => (timber ? TimberGeometry.passage(passage) : new VaultGeometry(passage, transition?.length)), [passage, timber, transition]))
  // Collision and lantern placement use the base geometry even when the visible vault is finer.
  const vault = useDisposable(useMemo(() => (!timber && curveDetail > 1 ? new VaultGeometry(passage, transition?.length, curveDetail) : undefined), [passage, timber, transition])) ?? geometry
  const floors = hollow ? passage.floors.flatMap(floor => hollow.cut(floor)) : passage.floors
  const paving = pavingOverride ?? transition?.stoneFloors ?? floors
  // A timber lining’s crown is the ceiling along its spans; a slab there would share its plane. Only the open elbows show the slab.
  const ceilings = timber ? passage.junctions : passage.floors
  // A run too short for a rib has none to draw or collide with.
  const collision = timber ? [] : [geometry.shell, geometry.ribs].filter(part => part.hasAttribute('position')).map(colliderGeometry)
  const crown = passage.floorY + passage.height
  return <group name={passage.name}>
    <RigidBody colliders={false} type='fixed'>
      <PassageSlabColliders floors={floors} passage={passage} />
      {ceilings.map((ceiling, i) => <FloorSlab key={i} bottom={crown} depth={floorThickness} material={material} polygon={ceiling} />)}
      {paving.map((floor, i) => <FloorSlab key={i} bottom={passage.floorY - floorThickness} depth={floorThickness} material={pavingMaterial} polygon={floor} />)}
      <Branch if={hollow}><SunkenPaving hollow={hollow!} material={material} /></Branch>
      <Branch not={timber}>{collision.map((args, i) => <TrimeshCollider key={i} args={args} />)}</Branch>
      <Branch if={timber}><TimberFrame geometry={geometry} lining={material} material={timber!} /></Branch>
      <Branch not={timber}>
        <mesh castShadow geometry={vault.shell} material={material} name='castle-barrel-vault' receiveShadow />
        <Branch if={vault.ribs.hasAttribute('position')}><mesh castShadow geometry={vault.ribs} material={material} name='castle-vault-ribs' receiveShadow /></Branch>
      </Branch>
    </RigidBody>
    <PendantLamps body={passageLantern} glow={passageLanternGlow} mounts={mounts} name={`${passage.name}-pendants`} />
  </group>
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
