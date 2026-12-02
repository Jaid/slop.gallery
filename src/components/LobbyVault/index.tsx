import type {Material} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import LobbyBalcony from '#component/LobbyBalcony'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import LobbyChandelierGeometry from '#src/lib/gallery/LobbyChandelierGeometry.ts'
import lobbyVault, {lobbyChandeliers} from '#src/lib/gallery/lobbyVault.ts'
import LobbyVaultGeometry, {lobbyVaultCollision} from '#src/lib/gallery/LobbyVaultGeometry.ts'
import CandleFlameMaterial from '#src/lib/materials/CandleFlameMaterial.ts'
import gold from '#src/lib/materials/gold.ts'
import LimestoneMaterial from '#src/lib/materials/LimestoneMaterial.ts'
import VaultGlassMaterial from '#src/lib/materials/VaultGlassMaterial.ts'
import {graphicsProfile, isHeavy} from '#src/lib/rendering/graphicsMode.ts'
import slopGallery from '#src/worlds/gallery/index.ts'

const {curveDetail} = graphicsProfile
const [, , lobbyZ] = slopGallery.room('lobby').origin

/**
 * The Lobby’s barrel vault with its glazed crown and rose window over the attics, the great chandeliers hanging from it and the balcony along the west attic.
 * Rendered inside the room’s group, at its center. `cladding` is the walls’ own travertine, carried on up the lunettes, and `trim` the travertine of their moldings.
 */
export default function LobbyVault({cladding, trim}: {
  cladding: Material
  /** the walls’ travertine trim, of which the balcony is built */
  trim: Material
}) {
  const geometry = useDisposable(useMemo(() => new LobbyVaultGeometry(curveDetail), []))
  const stone = useDisposable(useMemo(() => new LimestoneMaterial, []))
  // Painted bronze glazing bars, as on the Vesper’s and the Salon’s lanterns.
  const bars = useDisposable(useMemo(() => new MeshStandardNodeMaterial({
    color: hsl.integer(72, 31, 33),
    metalness: 0.5,
    roughness: 0.5,
  }), []))
  // Water-gilt fillets: on the vault, polished metal would mirror the dark glass around it and turn black, so the leaf keeps a
  // little body color and catches the room’s own light.
  const gilt = useDisposable(useMemo(() => new MeshStandardNodeMaterial({
    color: hsl.integer(80, 68, 71),
    metalness: 0.55,
    roughness: 0.34,
  }), []))
  // Cast conservatory glass like the floor’s, divided into the same panes as the bars in front of it.
  const glass = useDisposable(useMemo(() => new VaultGlassMaterial({
    heavy: isHeavy,
    paneSize: [lobbyVault.glazing.pane, lobbyVault.glazing.pane],
  }), []))
  const collision = useMemo(lobbyVaultCollision, [])
  return <group name='lobby-vault'>
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={collision} />
    </RigidBody>
    <mesh castShadow geometry={geometry.clad} material={cladding} name='lobby-vault-lunettes' receiveShadow />
    <mesh castShadow geometry={geometry.stone} material={stone} name='lobby-vault-stone' receiveShadow />
    <mesh castShadow geometry={geometry.gold} material={gilt} name='lobby-vault-gilding' receiveShadow />
    <mesh castShadow geometry={geometry.bars} material={bars} name='lobby-vault-glazing-bars' />
    {/* The glass lets the sun through: it casts no shadow, only its bars and tracery do. */}
    <mesh castShadow={false} geometry={geometry.glass} material={glass} name='lobby-vault-glass' />
    <mesh castShadow={false} geometry={geometry.roseGlass} material={glass} name='lobby-vault-rose-window' />
    <LobbyChandeliers />
    {/* Laid out in the museum’s meters, like the Hallway it leads to. */}
    <group position-z={-lobbyZ}><LobbyBalcony stone={trim} /></group>
  </group>
}

/**
 * The great chandeliers, each lighting its third of the Lobby through the lamp hung below its hub.
 */
function LobbyChandeliers() {
  const geometry = useDisposable(useMemo(() => new LobbyChandelierGeometry(lobbyChandeliers.anchorY - lobbyChandeliers.y), []))
  const candles = useDisposable(useMemo(() => new MeshStandardNodeMaterial({
    color: hsl.integer(87, 49, 90),
    roughness: 0.6,
  }), []))
  const flames = useDisposable(useMemo(() => new CandleFlameMaterial, []))
  return <group name='lobby-chandeliers'>
    {lobbyChandeliers.offsets.map(z => <group key={z} name={`lobby-chandelier-${z}`} position={[0, lobbyChandeliers.y, z]}>
      <mesh geometry={geometry.gilt} material={gold} name='lobby-chandelier-gilt' />
      <mesh geometry={geometry.candles} material={candles} name='lobby-chandelier-candles' />
      <mesh geometry={geometry.flames} material={flames} name='lobby-chandelier-flames' renderOrder={1} />
    </group>)}
  </group>
}
