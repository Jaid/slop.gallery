import type {NodeMaterial, Texture} from 'three/webgpu'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import CorridorStairs from '#component/CorridorStairs'
import CoveredPassage from '#component/CoveredPassage'
import {corridorFloorPlanks, corridorLanding, corridorLandingPaving, corridorPassage, corridorPaving, corridorUnlined} from '#src/lib/gallery/corridor.ts'
import {lodgeFloorOil} from '#src/lib/gallery/lodge.ts'
import lodgeTimber from '#src/lib/gallery/lodgeTimber.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import CorridorHall from '../CorridorHall/index.tsx'

const {mirrorReflections} = graphicsProfile

export default function CorridorRoom({lining, wood}: {
  /** the corridor’s board lining, shared with its walls and already lit by {@link lightIndoors} */
  lining: NodeMaterial
  wood: Texture
}) {
  // The corridor is lit by its lanterns alone, so its portals need their own copy of the timber.
  const timber = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial(lodgeTimber(wood))), [wood]))
  // The landing is laid with the Sienna’s boards, running on from its vestibule up to the stairs’ head tread.
  const landing = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(undefined, false)), []))
  // Everywhere else, from the Lodge’s threshold round to the foot of the flight, the oak runs down the hall, mirroring faintly in heavy mode like the Lodge’s planks, which lie at the same height.
  const floor = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(corridorFloorPlanks, mirrorReflections, lodgeFloorOil)), []))
  return <group name='corridor-room'>
    <CoveredPassage material={lining} passage={corridorPassage} paving={corridorPaving} pavingMaterial={floor} timber={timber} unlined={corridorUnlined} />
    <CorridorHall />
    <CoveredPassage material={lining} passage={corridorLanding} paving={corridorLandingPaving} pavingMaterial={landing} timber={timber} />
    <CorridorStairs lining={lining} timber={timber} />
  </group>
}
