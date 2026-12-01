import type {NodeMaterial, Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import CorridorStairs from '#component/CorridorStairs'
import CoveredPassage, {PassageSlabColliders} from '#component/CoveredPassage'
import FloorSlab from '#component/FloorSlab'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import PendantLamps from '#component/PendantLamps'
import TimberFrame from '#component/TimberFrame'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {corridorHallFloor, corridorLanding, corridorLandingPaving, corridorPassage, corridorTurnPaving, corridorTurnTimberSpans} from '#src/lib/gallery/corridor.ts'
import CorridorHallGeometry from '#src/lib/gallery/corridor/CorridorHallGeometry.ts'
import MeridianSign from '#src/lib/gallery/corridor/MeridianSign.ts'
import {corridorHall, corridorSurveyPanel, corridorTurnLanterns} from '#src/lib/gallery/corridorHall.ts'
import {floorThickness} from '#src/lib/gallery/floors.ts'
import lodgeTimber from '#src/lib/gallery/lodgeTimber.ts'
import TimberGeometry from '#src/lib/gallery/passages/TimberGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import CorridorHallMaterials from '#src/lib/materials/corridor/CorridorHallMaterials.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'

const {floorY, height} = corridorPassage

export default function CorridorRoom({lining, wood}: {
  /** The boards of the retained turns and stairs, already lit indoors. */
  lining: NodeMaterial
  wood: Texture
}) {
  const timber = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial(lodgeTimber(wood))), [wood]))
  const turns = useDisposable(useMemo(() => new TimberGeometry(corridorTurnTimberSpans), []))
  const hall = useDisposable(useMemo(() => new CorridorHallGeometry, []))
  const sign = useDisposable(useMemo(() => new MeridianSign, []))
  const materials = useDisposable(useMemo(() => new CorridorHallMaterials, []))
  const collision = useMemo(() => hall.collisionParts.map(colliderGeometry), [hall])
  // The landing is laid with the Sienna’s boards, running on from its vestibule up to the stairs’ head tread.
  const landing = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(undefined, false)), []))
  const {bodyDepth, centerY, plateHeight, plateWidth} = corridorSurveyPanel
  return <group name='corridor-room'>
    <RigidBody colliders={false} name='corridor-passage' type='fixed'>
      <PassageSlabColliders passage={corridorPassage} />
      {corridorPassage.junctions.map((polygon, i) => <FloorSlab key={i} bottom={floorY + height} depth={floorThickness} material={lining} polygon={polygon} />)}
      {corridorTurnPaving.map((polygon, i) => <FloorSlab key={i} bottom={floorY - floorThickness} depth={floorThickness} material={lining} polygon={polygon} />)}
      <TimberFrame geometry={turns} lining={lining} material={timber} />
      <FloorSlab bottom={floorY - floorThickness} depth={floorThickness} material={materials.floor} name='corridor-terrazzo' polygon={corridorHallFloor} />
      {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
      <mesh castShadow geometry={hall.vault} material={materials.vault} name='corridor-meridian-vault' receiveShadow />
      <mesh castShadow geometry={hall.portals} material={materials.enamel} name='corridor-meridian-portals' receiveShadow />
      <mesh geometry={hall.housings} material={materials.housing} name='corridor-coffer-housings' receiveShadow />
      <mesh geometry={hall.bronze} material={materials.bronze} name='corridor-bronze-work' receiveShadow />
      <mesh geometry={hall.glass} material={materials.opal} name='corridor-opal-coffers' />
      <mesh geometry={hall.displays} material={materials.display} name='corridor-survey-panels' receiveShadow />
      <mesh geometry={hall.displayGlass} material={materials.indicators} name='corridor-survey-sconces' />
      <mesh geometry={hall.dialBase} material={materials.bronze} name='corridor-survey-dial-rim' receiveShadow />
      <mesh geometry={hall.dial} material={materials.dial} name='corridor-survey-dial' receiveShadow />
      <mesh material={sign} name='corridor-meridian-sign' position={[corridorHall.x + corridorHall.clearHalfWidth - bodyDepth - 0.001, floorY + centerY, corridorHall.meridian]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[plateWidth, plateHeight]} />
      </mesh>
    </RigidBody>
    <PendantLamps body={passageLantern} glow={passageLanternGlow} mounts={corridorTurnLanterns} name='corridor-turn-pendants' />
    <CoveredPassage material={lining} passage={corridorLanding} paving={corridorLandingPaving} pavingMaterial={landing} timber={timber} />
    <CorridorStairs lining={lining} timber={timber} />
  </group>
}
