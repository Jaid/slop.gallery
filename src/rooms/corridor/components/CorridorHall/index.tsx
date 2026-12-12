import type {Boards} from '#src/lib/materials/woods.ts'

import {RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {Color} from 'three/webgpu'
import WoodMaterial from 'wood-materials'

import PendantLamps from '#component/PendantLamps'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import corridorHall, {corridorHallLanterns, corridorHallRunner} from '#src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '#src/lib/gallery/CorridorHallGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import HallRunnerMaterial from '#src/lib/materials/HallRunnerMaterial.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import {boardTimber, createBoards, woodFinishes} from '#src/lib/materials/woods.ts'

const {floorY, runner, bays} = corridorHall
const {center: [runnerX, runnerZ], size: [runnerWidth, runnerLength]} = corridorHallRunner
/** Narrow pale boards under the roof, along the hall, which throw the lanterns’ light back down between the frames. */
const roofBoards: Boards = {
  layout: {
    axis: 'z',
    width: 0.13,
    length: [2.4, 4.6],
    bevel: 0.003,
    seam: 0.0022,
    seed: 59,
    seamColor: hsl.integer(54, 36, 16),
  },
  timber: {
    ...boardTimber('Corridor roof boards', [hsl.integer(62, 42, 40), hsl.integer(68, 46, 56)], hsl.integer(58, 44, 28), 0.2),
    rings: 110,
    meander: 4,
  },
}
/** The lanterns’ light thrown back by the lit plaster and floor onto the faces of the timbers and boards that turn away from every lantern, like the outer sides of the purlins and the ridge beam: a warm glow of about a tenth of their own color. */
const bounceColor = new Color(hsl.integer(74, 40, 38))
const bounce = [bounceColor.r, bounceColor.g, bounceColor.b] as const
/** The runner’s medallions repeat as the bays do, each under a lantern; only the first bay, a little shorter, puts its own a few centimeters off. */
const runnerPeriod = bays[1][1] - bays[1][0]
const runnerPhase = (bays[1][0] + bays[1][1]) / 2

/** The Corridor’s long hall as a timber-framed gallery, see {@link corridorHall}: its frames, roof and gables, which collide, the runner down the middle of its floor and the lanterns in its bays. Its walls and floor are the Corridor’s own. */
export default function CorridorHall() {
  const geometry = useDisposable(useMemo(() => new CorridorHallGeometry, []))
  const collision = useMemo(() => [geometry.timber, geometry.boarding].map(colliderGeometry), [geometry])
  // Old, dark-oiled oak for the frames, rails and casing, which stands out from the plaster.
  const oak = useDisposable(useMemo(() => lightIndoors(new WoodMaterial(woodFinishes.hallOak, {glow: bounce})), []))
  const boarding = useDisposable(useMemo(() => lightIndoors(createBoards(roofBoards, {
    roughness: 0.8,
    reflections: 0.2,
  }, {glow: bounce})), []))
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
