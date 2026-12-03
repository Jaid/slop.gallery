import type {PlankLayout} from '#src/lib/materials/planks.ts'

import {RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {vec3} from 'three/tsl'
import {Color} from 'three/webgpu'

import PendantLamps from '#component/PendantLamps'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import corridorHall, {corridorHallLanterns, corridorHallRunner} from '#src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '#src/lib/gallery/CorridorHallGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import BoardedCeilingMaterial from '#src/lib/materials/BoardedCeilingMaterial.ts'
import GrainedWoodMaterial from '#src/lib/materials/GrainedWoodMaterial.ts'
import HallRunnerMaterial from '#src/lib/materials/HallRunnerMaterial.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'

const {floorY, runner, bays} = corridorHall
const {center: [runnerX, runnerZ], size: [runnerWidth, runnerLength]} = corridorHallRunner
/** Narrow pale boards under the roof, along the hall, which throw the lanterns’ light back down between the frames. */
const roofPlanks: PlankLayout = {
  axis: 'z',
  width: 0.13,
  length: [2.4, 4.6],
  knots: 0.12,
  bevel: 0.003,
  seam: 0.0022,
  seed: 59,
  figure: {
    meander: 4,
    rings: 110,
  },
  colors: {
    dark: hsl.integer(62, 42, 40),
    light: hsl.integer(68, 46, 56),
    ring: hsl.integer(58, 44, 28),
    seam: hsl.integer(54, 36, 16),
  },
}
/** Old, dark-oiled oak for the frames, rails, casing and benches, which stands out from the plaster. */
const frameOak = {
  heartwood: [hsl.integer(53, 48, 27), hsl.integer(59, 52, 43)],
  latewood: hsl.integer(49, 44, 15),
} as const
/** The lanterns’ light thrown back by the lit plaster and floor onto the faces of the timbers and boards that turn away from every lantern, like the outer sides of the purlins and the ridge beam: a warm glow of about a tenth of their own color. */
const bounce = vec3(...new Color(hsl.integer(74, 40, 38)))
/** The runner’s medallions repeat as the bays do, each under a lantern; only the first bay, a little shorter, puts its own a few centimeters off. */
const runnerPeriod = bays[1][1] - bays[1][0]
const runnerPhase = (bays[1][0] + bays[1][1]) / 2

/** The Corridor’s long hall as a timber-framed gallery, see {@link corridorHall}: its frames, roof and gables, which collide, the runner down the middle of its floor and the lanterns in its bays. Its walls and floor are the Corridor’s own. */
export default function CorridorHall() {
  const geometry = useDisposable(useMemo(() => new CorridorHallGeometry, []))
  const collision = useMemo(() => [geometry.timber, geometry.boarding].map(colliderGeometry), [geometry])
  const oak = useDisposable(useMemo(() => lightIndoors(new GrainedWoodMaterial(frameOak, {
    roughness: 0.62,
    envMapIntensity: 0.25,
    bounce,
  })), []))
  const boarding = useDisposable(useMemo(() => lightIndoors(new BoardedCeilingMaterial(roofPlanks, {bounce})), []))
  const rug = useDisposable(useMemo(() => lightIndoors(new HallRunnerMaterial({
    center: corridorHallRunner.center,
    length: runnerLength,
    period: runnerPeriod,
    phase: runnerPhase,
    width: runnerWidth,
  })), []))
  return <group name='corridor-hall'>
    <RigidBody colliders={false} type='fixed'>
      {collision.map((args, i) => <TrimeshCollider key={i} args={args} />)}
      <mesh castShadow geometry={geometry.timber} material={oak} name='corridor-hall-frame' receiveShadow />
      <mesh castShadow geometry={geometry.boarding} material={boarding} name='corridor-hall-roof' receiveShadow />
    </RigidBody>
    <mesh material={rug} name='corridor-hall-runner' position={[runnerX, floorY + runner.thickness / 2, runnerZ]} receiveShadow>
      <boxGeometry args={[runnerWidth, runner.thickness, runnerLength]} />
    </mesh>
    <PendantLamps body={passageLantern} glow={passageLanternGlow} mounts={corridorHallLanterns} name='corridor-hall-pendants' />
  </group>
}
