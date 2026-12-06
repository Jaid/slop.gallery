import type {NodeMaterial, Texture} from 'three/webgpu'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import CoveredPassage from '#component/CoveredPassage'
import CoveredRoute from '#component/CoveredRoute'
import TimberTransition from '#component/TimberTransition'
import {bastionApproach, bastionCurve, bastionDoorwayRises, bastionGateLantern, bastionMouth, bastionOrigin, bastionPool, bastionTransition} from '#src/lib/gallery/bastion.ts'
import {bastionLink, bastionLinkGate, climbMouthHollow, lodgeSpur, lodgeSpurGrille} from '#src/lib/gallery/bastionNetwork.ts'
import {climbApproach, climbApproachLantern, climbApproachPools, climbApproachRises, climbElbowLantern, climbHairpin, climbMouth, climbRun} from '#src/lib/gallery/climb.ts'
import lodgeTimber from '#src/lib/gallery/lodgeTimber.ts'
import useLodgeFloor from '#src/lib/gallery/useLodgeFloor.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import LodgeWoodMaterial from '#src/lib/materials/LodgeWoodMaterial.ts'
import PuddledCastleStoneMaterial from '#src/lib/materials/PuddledCastleStoneMaterial.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import BastionArmor from '#src/rooms/bastion/components/BastionArmor/index.tsx'
import BastionCistern from '#src/rooms/bastion/components/BastionCistern/index.tsx'
import BastionGrille from '#src/rooms/bastion/components/BastionGrille/index.tsx'

const {mirrorReflections} = graphicsProfile
const lanterns = [bastionGateLantern]
const elbowMounts = [climbElbowLantern]
const approachMounts = [climbApproachLantern]
const pools = [bastionPool]

/** Both castle-stone wings and their curved link: around the apse into Lodge and up the western hairpin into Forge, the cistern behind the Forge’s vestibule and the suit of armor at the end of the blind branch beside the Lodge, in front of the barred window onto the climb to the Lodge. Water stands in puddles on the curve’s paving where it lies level round the apse, and in a pool on the landing where the link opens, and on the approach to the Forge round the drain the cistern spills into. */
export default function BastionRoom({material, wood}: {
  material: NodeMaterial
  wood: Texture
}) {
  const lining = useDisposable(useMemo(() => lightIndoors(new LodgeWoodMaterial), []))
  const timber = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial(lodgeTimber(wood))), [wood]))
  // The Lodge’s plank floor, continued board for board into the timber transition.
  const floor = useLodgeFloor()
  // The passages’ stone with puddles on it, clear of the doorways onto other floors, which mirror the passage in heavy mode: one per level they stand at.
  const curvePaving = useDisposable(useMemo(() => lightIndoors(new PuddledCastleStoneMaterial({
    level: bastionOrigin[1],
    pools,
    rises: bastionDoorwayRises,
    reflections: mirrorReflections,
  })), []))
  // level with the Forge’s floor, so they share its mirror
  const approachPaving = useDisposable(useMemo(() => lightIndoors(new PuddledCastleStoneMaterial({
    level: climbApproach.route.end.y,
    pools: climbApproachPools,
    rises: climbApproachRises,
    reflections: mirrorReflections,
  })), []))
  return <group name='bastion-room'>
    <CoveredPassage hollow={climbMouthHollow} material={material} mounts={elbowMounts} passage={climbMouth} />
    <CoveredRoute material={material} passage={climbHairpin} />
    <CoveredRoute material={material} passage={climbRun} />
    <CoveredRoute material={material} mounts={approachMounts} passage={climbApproach} pavingMaterial={approachPaving} />
    <BastionCistern stone={material} />
    <CoveredRoute material={material} passage={bastionLink} />
    <CoveredRoute material={material} passage={lodgeSpur} />
    <BastionArmor />
    <BastionGrille grille={lodgeSpurGrille} name='bastion-lodge-spur-window' />
    <BastionGrille grille={bastionLinkGate} name='bastion-link-gate' />
    <CoveredPassage material={material} passage={bastionMouth} />
    <CoveredRoute lanterns={lanterns} material={material} passage={bastionCurve} pavingMaterial={curvePaving} />
    <CoveredPassage material={material} passage={bastionApproach} transition={bastionTransition} />
    <TimberTransition floor={floor} lining={lining} timber={timber} transition={bastionTransition} />
  </group>
}
