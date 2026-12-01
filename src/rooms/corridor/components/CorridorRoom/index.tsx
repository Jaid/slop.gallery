import type {NodeMaterial, Texture} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import CorridorStairs from '#component/CorridorStairs'
import CoveredPassage from '#component/CoveredPassage'
import PassageSlabs from '#component/PassageSlabs'
import PendantLamps from '#component/PendantLamps'
import TimberFrame from '#component/TimberFrame'
import {corridorBoardPaving, corridorHallLanterns, corridorLanding, corridorLandingPaving, corridorPassage, corridorTimberSpans} from '#src/lib/gallery/corridor.ts'
import lodgeTimber from '#src/lib/gallery/lodgeTimber.ts'
import TimberGeometry from '#src/lib/gallery/passages/TimberGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'

import SoundingLine from './SoundingLine.tsx'

export default function CorridorRoom({lining, wood}: {
  /** the corridor’s board lining, shared with its walls and already lit by {@link lightIndoors} */
  lining: NodeMaterial
  wood: Texture
}) {
  // The corridor is lit by its lanterns alone, so its portals need their own copy of the timber.
  const timber = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial(lodgeTimber(wood))), [wood]))
  // The landing is laid with the Sienna’s boards, running on from its vestibule up to the stairs’ head tread.
  const landing = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(undefined, false)), []))
  const approach = useDisposable(useMemo(() => new TimberGeometry(corridorTimberSpans), []))
  return <group name='corridor-room'>
    <RigidBody colliders={false} type='fixed'>
      <PassageSlabs ceilings={corridorPassage.junctions} material={lining} passage={corridorPassage} paving={corridorBoardPaving} />
      <TimberFrame geometry={approach} lining={lining} material={timber} />
    </RigidBody>
    <SoundingLine />
    <PendantLamps body={passageLantern} glow={passageLanternGlow} mounts={corridorHallLanterns} name='corridor-pendants' />
    <CoveredPassage material={lining} passage={corridorLanding} paving={corridorLandingPaving} pavingMaterial={landing} timber={timber} />
    <CorridorStairs lining={lining} timber={timber} />
  </group>
}
