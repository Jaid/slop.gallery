import type {NodeMaterial} from 'three/webgpu'

import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import CorridorStairs from '#component/CorridorStairs'
import CoveredPassage from '#component/CoveredPassage'
import corridor, {corridorFloorboards, corridorLanding, corridorLandingPaving, corridorPassage, corridorPaving, corridorUnlined} from '#src/lib/gallery/corridor.ts'
import {lodgeFloorOil} from '#src/lib/gallery/lodge.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import passageOak from '#src/lib/materials/passageOak.ts'
import PlankFloorMaterial from '#src/lib/materials/PlankFloorMaterial.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import CorridorHall from '../CorridorHall/index.tsx'

const {mirrorReflections} = graphicsProfile

export default function CorridorRoom({lining}: {
  /** the corridor’s board lining, shared with its walls and already lit by {@link lightIndoors} */
  lining: NodeMaterial
}) {
  const timber = passageOak()
  // The landing is laid with the Sienna’s boards, running on from its vestibule up to the stairs’ head tread.
  const landing = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(undefined, false)), []))
  // Everywhere else, from the Lodge’s threshold round to the foot of the flight, the oak runs down the hall, oiled like the Lodge’s planks, though only the oak mirrors faintly in heavy mode.
  const floor = useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(corridorFloorboards, mirrorReflections, lodgeFloorOil)), []))
  const reflection = floor.reflectionTarget
  return <group name='corridor-room'>
    <CoveredPassage material={lining} passage={corridorPassage} paving={corridorPaving} pavingMaterial={floor} timber={timber} unlined={corridorUnlined} />
    {/* The oak’s mirror plane, laid on the floor in the middle of the long hall; the reflection only takes up a plane that hangs in the scene. */}
    <Branch if={reflection}><group position={[corridor.center[0], corridorPassage.floorY, corridor.center[1]]} rotation-x={-Math.PI / 2}><primitive object={reflection!} /></group></Branch>
    <CorridorHall />
    <CoveredPassage material={lining} passage={corridorLanding} paving={corridorLandingPaving} pavingMaterial={landing} timber={timber} />
    <CorridorStairs lining={lining} timber={timber} />
  </group>
}
