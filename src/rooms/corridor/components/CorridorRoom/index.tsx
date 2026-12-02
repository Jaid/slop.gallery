import type {NodeMaterial, Texture} from 'three/webgpu'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import CorridorStairs from '#component/CorridorStairs'
import CoveredPassage from '#component/CoveredPassage'
import PendantLamps from '#component/PendantLamps'
import TimberFrame from '#component/TimberFrame'
import {corridorHallLanterns, corridorLanding, corridorLandingPaving, corridorPassage, corridorPaving, corridorStraightFloor, corridorTurnSpans} from '#src/lib/gallery/corridor.ts'
import CooperLantern from '#src/lib/gallery/corridor/CooperLantern.ts'
import CorridorHallGeometry from '#src/lib/gallery/corridor/CorridorHallGeometry.ts'
import HallMaterials from '#src/lib/gallery/corridor/HallMaterials.ts'
import lodgeTimber from '#src/lib/gallery/lodgeTimber.ts'
import TimberGeometry from '#src/lib/gallery/passages/TimberGeometry.ts'
import {passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'

const lantern = new CooperLantern
export default function CorridorRoom({lining, wood}: {
  /** the corridor’s original board lining, shared with its walls and already lit by {@link lightIndoors} */
  lining: NodeMaterial
  wood: Texture
}) {
  const timber = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial(lodgeTimber(wood))), [wood]))
  const materials = useDisposable(useMemo(() => new HallMaterials, []))
  const hall = useDisposable(useMemo(() => new CorridorHallGeometry, []))
  const turns = useDisposable(useMemo(() => new TimberGeometry(corridorTurnSpans), []))
  const head = useDisposable(useMemo(() => TimberGeometry.passage(corridorLanding), []))
  // The landing is laid with the Sienna’s boards, running on from its vestibule up to the stairs’ head tread.
  const landing = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(undefined, false)), []))
  return <group name='corridor-room'>
    <CoveredPassage
      lining={<>
        <TimberFrame geometry={turns} lining={lining} material={timber} />
        <group name='corridor-forked-bents'><TimberFrame geometry={hall} lining={materials.boarding} material={materials.oak} /></group>
      </>}
      material={lining} passage={corridorPassage} paving={corridorPaving} pavingMaterial={polygon => (polygon === corridorStraightFloor ? materials.floor : lining)}
    />
    <PendantLamps body={lantern} glow={passageLanternGlow} mounts={corridorHallLanterns} name='corridor-ridge-lanterns' />
    <CoveredPassage lining={<TimberFrame geometry={head} lining={lining} material={timber} />} material={lining} passage={corridorLanding} paving={corridorLandingPaving} pavingMaterial={landing} />
    <CorridorStairs lining={lining} timber={timber} />
  </group>
}
