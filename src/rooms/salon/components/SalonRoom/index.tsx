import type {Material, Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {positionWorld, vec3} from 'three/tsl'
import {Color} from 'three/webgpu'

import EngravedPlate from '#component/EngravedPlate'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import RoomFloor from '#component/RoomFloor'
import CrumbledStoneGeometry from '#src/lib/gallery/CrumbledStoneGeometry.ts'
import formatByline from '#src/lib/gallery/formatByline.ts'
import {salonSculptureSocket, salonTerrazzo} from '#src/lib/gallery/salon.ts'
import salonLantern, {salonDomeSpringY, salonLanternBase} from '#src/lib/gallery/salonLantern.ts'
import SalonLanternGeometry, {lanternPaneSize, salonLanternCollision, shellFilletLines} from '#src/lib/gallery/SalonLanternGeometry.ts'
import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import {salonSculpture} from '#src/lib/gallery/salonSculpture.ts'
import salonStoneMaterial from '#src/lib/gallery/salonStoneMaterial.ts'
import ArchitecturalPlasterMaterial from '#src/lib/materials/ArchitecturalPlasterMaterial.ts'
import CrownGlassMaterial from '#src/lib/materials/CrownGlassMaterial.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import ShellInlayMaterial from '#src/lib/materials/ShellInlayMaterial.ts'
import TerrazzoFloorMaterial, {blackTerrazzo, venetianTerrazzo} from '#src/lib/materials/TerrazzoFloorMaterial.ts'
import VaultGlassMaterial from '#src/lib/materials/VaultGlassMaterial.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {graphicsProfile, isHeavy} from '#src/lib/rendering/graphicsMode.ts'
import slopGallery from '#src/worlds/gallery/index.ts'

import SalonDado from '../SalonDado/index.tsx'
import SalonMezzanine from '../SalonMezzanine/index.tsx'
import SalonOttoman from '../SalonOttoman/index.tsx'
import SalonSculpture from '../SalonSculpture/index.tsx'

const {mirrorReflections} = graphicsProfile
const room = slopGallery.room('salon')
/** the walls of the ground floor, which the dado runs along */
const groundWalls = slopGallery.walls.filter(wall => wall.room === 'salon' && wall.center[1] === room.floorY)
/**
 * The daylight the lantern bounces round, which the renderer leaves out: the sky’s through the windows, cool, the more the higher up inside the drum, and the sunlit floor’s, warm, onto the ceilings of both stories.
 * Without it, the ceilings, the drum and the dome would only get the fill’s olive ground light and turn khaki and dull.
 */
const bounce = daylight.mul(vec3(...new Color(hsl.integer(269, 100, 92))).mul(positionWorld.y.smoothstep(salonLanternBase, salonDomeSpringY).mul(0.05).add(0.05)).add(vec3(...new Color(hsl.integer(69, 100, 95.7))).mul(0.025)))

/** The Salon: walls frescoed in Pompeian red over a socle painted as marble and hung frame to frame, polished terrazzo underfoot and, round an open well over the sculpture, a second story level with the Lobby’s balcony, under a lantern after the Tribuna of the Uffizi. */
export default function SalonRoom({glass, stone}: {
  glass: Material
  stone: Texture
}) {
  const terrazzo = useDisposable(useMemo(() => new TerrazzoFloorMaterial({
    center: room.center,
    size: room.size,
    field: venetianTerrazzo,
    border: blackTerrazzo,
    inset: salonTerrazzo.border,
    reflections: mirrorReflections,
    ...salonTerrazzo.polish,
  }), []))
  const floor = useMemo(() => ({
    slab: terrazzo,
    reflection: terrazzo.reflectionTarget ?? undefined,
  }), [terrazzo])
  // Lime stucco a shade toward pink rather than yellow, so the shade under the ceilings doesn’t turn khaki.
  const stucco = useDisposable(useMemo(() => new ArchitecturalPlasterMaterial({
    baseColor: hsl.integer(63, 36, 91),
    bounce,
    heavy: isHeavy,
    roughness: 0.86,
  }), []))
  return <group name='salon'>
    <group position={[room.center[0], 0, room.center[1]]}>
      <RoomFloor glass={glass} materials={floor} room={room} stone={stone} />
      <SalonMezzanine stucco={stucco} />
      <Lantern stucco={stucco} />
    </group>
    <SalonDado walls={groundWalls} />
    <SalonOttoman />
    <SculptureSocket />
  </group>
}

/** The upper story’s ceiling and its lantern: the drum’s windows and the lantern over the dome’s eye let the sun in, the stucco, the shells, the gilding and the bronze shade it. */
function Lantern({stucco}: {stucco: Material}) {
  const geometry = useDisposable(useMemo(() => new SalonLanternGeometry(salonMezzanine.size), []))
  const collision = useMemo(() => salonLanternCollision(salonMezzanine.size), [])
  const shells = useDisposable(useMemo(() => new ShellInlayMaterial({
    bounce,
    crease: salonLantern.shells.crease,
    heavy: isHeavy,
    lines: shellFilletLines(),
  }), []))
  // Old drawn glass in the windows, faintly rippled and a little dusty along the sills; the fast one is the lantern’s.
  const windowGlass = useDisposable(useMemo(() => (isHeavy ? new CrownGlassMaterial({
    name: 'salon-window-glass-heavy',
    ior: 1.52,
    absorption: 0.04,
    specularColor: hsl.integer(80, 100, 96.6),
    clearcoat: 0.3,
    envMapIntensity: 1.2,
    paneSize: [salonLantern.window.width, salonLantern.window.crown - salonLantern.window.sill],
    bodyColor: hsl.integer(133, 34, 96),
    haze: 0.02,
    smudges: 0.035,
    grime: 0.3,
    waviness: 0.003,
  }) : new VaultGlassMaterial({heavy: isHeavy})), []))
  // The Lobby vault’s cast glass over the eye, a pane in each of its slopes.
  const lanternGlass = useDisposable(useMemo(() => new VaultGlassMaterial({
    heavy: isHeavy,
    paneSize: lanternPaneSize,
  }), []))
  return <group name='salon-lantern'>
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={collision} />
    </RigidBody>
    <mesh castShadow geometry={geometry.stucco} material={stucco} name='salon-lantern-ceiling' receiveShadow />
    <mesh castShadow geometry={geometry.sails} material={shells} name='salon-dome' receiveShadow />
    <mesh castShadow geometry={geometry.roof} material={metal(metalFinishes.roofCopper)} name='salon-roof' receiveShadow />
    <mesh castShadow geometry={geometry.gilt} material={metal(metalFinishes.gold)} name='salon-lantern-gilding' receiveShadow />
    <mesh castShadow geometry={geometry.bronze} material={metal(metalFinishes.glazingBronze)} name='salon-lantern-bronze' receiveShadow />
    {/* The glass lets the sun through: it casts no shadow, only its bars do. */}
    <mesh castShadow={false} geometry={geometry.windowGlass} material={windowGlass} name='salon-lantern-windows' />
    <mesh castShadow={false} geometry={geometry.lanternGlass} material={lanternGlass} name='salon-lantern-glass' />
  </group>
}
/** The sculpture and its socket share the selected stone. A brass plate on the socket faces the doorway and names the work, the model that made it and the year. */
function SculptureSocket() {
  const {position, size} = salonSculptureSocket
  const [width, height, depth] = size
  const geometry = useDisposable(useMemo(() => new CrumbledStoneGeometry(size), [size]))
  const stone = salonStoneMaterial()
  return <>
    <RigidBody colliders={false} name='salon-sculpture-socket' position={position} type='fixed'>
      <CuboidCollider args={[width / 2, height / 2, depth / 2]} position={[0, height / 2, 0]} />
      <mesh castShadow geometry={geometry} material={stone} name='sculpture socket' position={[0, height / 2, 0]} receiveShadow />
      <EngravedPlate byline={formatByline(salonSculpture.metadata.author.model.title, salonSculpture.year)} heading={salonSculpture.title} name='salon-sculpture-plate' position={[0, height / 2, depth / 2]} />
    </RigidBody>
    <SalonSculpture material={stone} />
  </>
}
