import type {Boards} from '#src/lib/materials/woods.ts'

import {RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {Color} from 'three/webgpu'
import WoodMaterial, {dryingChecks} from 'wood-materials'

import PendantLamps from '#component/PendantLamps'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import corridorHall, {corridorHallLanterns} from '#src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '#src/lib/gallery/CorridorHallGeometry.ts'
import {passageLantern, passageLanternGlow} from '#src/lib/gallery/pendants/passageLantern.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import {boardTimber, createBoards, woodFinishes} from '#src/lib/materials/woods.ts'

import cloth from './rugs/cloth.ts'
import kilim from './rugs/kilim.ts'
import WovenMaterial from './rugs/WovenMaterial.ts'

/** Narrow pale boards under the roof, along the hall, which throw the lanterns’ light back down between the frames. */
const roofBoards: Boards = {
  layout: {
    angle: Math.PI / 2,
    width: 0.13,
    length: [2.4, 4.6],
    bevel: 0.003,
    seam: 0.0022,
    seed: 59,
  },
  timber: {
    ...boardTimber('Corridor roof boards', {
      dark: hsl.integer(62, 42, 40),
      light: hsl.integer(68, 46, 56),
      ring: hsl.integer(58, 44, 28),
    }, 0.2),
    rings: 110,
    meander: 4,
  },
}
/** The lanterns’ light thrown back by the lit plaster and floor onto the faces of the timbers and boards that turn away from every lantern, like the outer sides of the purlins and the ridge beam: a warm glow of about a tenth of their own color. */
const bounceColor = new Color(hsl.integer(74, 40, 38))
const bounce = [bounceColor.r, bounceColor.g, bounceColor.b] as const
/** The frames’ oak was framed green and tore open along its fibers as it dried. */
const driedOpen = dryingChecks({
  chance: 0.6,
  width: 0.005,
})

/** The Corridor’s long hall as a timber-framed gallery, see {@link corridorHall}: its frames, roof and gables, which collide, and the rugs and lanterns in its bays. Its walls and floor are the Corridor’s own. */
export default function CorridorHall() {
  const geometry = useDisposable(useMemo(() => new CorridorHallGeometry, []))
  const collision = useMemo(() => [geometry.timber, geometry.boarding].map(colliderGeometry), [geometry])
  // Old, dark-oiled oak for the frames, rails and casing, which stands out from the plaster.
  const oak = useDisposable(useMemo(() => lightIndoors(new WoodMaterial(woodFinishes.hallOak, {
    glow: bounce,
    marks: driedOpen,
  })), []))
  const boarding = useDisposable(useMemo(() => lightIndoors(createBoards(roofBoards, {
    roughness: 0.8,
  }, {glow: bounce})), []))
  const rugs = useDisposable(useMemo(() => cloth(kilim), []))
  const wool = useDisposable(useMemo(() => lightIndoors(new WovenMaterial(kilim)), []))
  return <group name='corridor-hall'>
    <RigidBody colliders={false} type='fixed'>
      {collision.map((args, i) => <TrimeshCollider key={i} args={args} />)}
      <mesh castShadow geometry={geometry.timber} material={oak} name='corridor-hall-frame' receiveShadow />
      <mesh castShadow geometry={geometry.boarding} material={boarding} name='corridor-hall-roof' receiveShadow />
    </RigidBody>
    <mesh geometry={rugs} material={wool} name='corridor-hall-rugs' receiveShadow />
    <PendantLamps body={passageLantern} glow={passageLanternGlow} mounts={corridorHallLanterns} name='corridor-hall-pendants' />
  </group>
}
