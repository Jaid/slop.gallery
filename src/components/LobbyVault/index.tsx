import type {Material} from 'three/webgpu'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import LobbyChandelier from '#component/LobbyChandelier'
import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import LobbyChandelierGeometry from '#src/lib/gallery/LobbyChandelierGeometry.ts'
import lobbyVault, {lobbyChandeliers} from '#src/lib/gallery/lobbyVault.ts'
import LobbyVaultGeometry, {lobbyVaultCollision} from '#src/lib/gallery/LobbyVaultGeometry.ts'
import CandleFlameMaterial from '#src/lib/materials/CandleFlameMaterial.ts'
import VaultGlassMaterial from '#src/lib/materials/VaultGlassMaterial.ts'
import {graphicsProfile, isHeavy} from '#src/lib/rendering/graphicsMode.ts'

const {curveDetail} = graphicsProfile

/**
 * The Lobby’s glazed barrel vault with its stone shoulders and rose window, and the great chandeliers hanging from it.
 * Rendered inside the room’s group, at its center. `cladding` is the walls’ own travertine, carried on up the north lunette, and `plaster` the picture walls’ celadon, carried on up the south one.
 */
export default function LobbyVault({cladding, lamps, plaster, stone}: {
  cladding: Material
  /** the global id of the lamp each chandelier carries, in the order of their offsets, north to south */
  lamps: ReadonlyArray<string>
  plaster: Material
  stone: Material
}) {
  const geometry = useDisposable(useMemo(() => new LobbyVaultGeometry(curveDetail), []))
  // Painted bronze glazing bars, as on the Vesper’s and the Salon’s lanterns.
  const bars = useDisposable(useMemo(() => new MeshStandardNodeMaterial({
    color: hsl.integer(72, 31, 33),
    metalness: 0.5,
    roughness: 0.5,
  }), []))
  // Water-gilt ornament: on the vault, polished metal would mirror its dark surroundings and turn black, so the leaf keeps a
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
  // The actual lunettes and the pane sealing the rose: no rectangular end collider across the upper doorway.
  const collision = useMemo(() => [lobbyVaultCollision(), colliderGeometry(geometry.clad), colliderGeometry(geometry.southLunette), colliderGeometry(geometry.roseGlass)], [geometry])
  return <group name='lobby-vault'>
    <RigidBody colliders={false} type='fixed'>
      {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
    </RigidBody>
    <mesh castShadow geometry={geometry.clad} material={cladding} name='lobby-vault-north-lunette' receiveShadow />
    <mesh castShadow geometry={geometry.southLunette} material={plaster} name='lobby-vault-south-lunette' receiveShadow />
    <mesh castShadow geometry={geometry.stone} material={stone} name='lobby-vault-stone' receiveShadow />
    <mesh castShadow geometry={geometry.gold} material={gilt} name='lobby-vault-gilding' receiveShadow />
    <mesh castShadow geometry={geometry.bars} material={bars} name='lobby-vault-glazing-bars' />
    {/* The glass lets the sun through: it casts no shadow, only its bars and tracery do. */}
    <mesh castShadow={false} geometry={geometry.glass} material={glass} name='lobby-vault-glass' />
    <mesh castShadow={false} geometry={geometry.roseGlass} material={glass} name='lobby-vault-rose-window' />
    <LobbyChandeliers lamps={lamps} />
  </group>
}

/**
 * The great chandeliers, each lighting its third of the Lobby through the lamp hung below its hub, which swings along with it.
 */
function LobbyChandeliers({lamps}: {
  /** the global id of each one’s lamp, in the order of their offsets, north to south */
  lamps: ReadonlyArray<string>
}) {
  const geometry = useDisposable(useMemo(() => new LobbyChandelierGeometry(lobbyChandeliers.anchorY - lobbyChandeliers.y), []))
  const candles = useDisposable(useMemo(() => new MeshStandardNodeMaterial({
    color: hsl.integer(87, 49, 90),
    roughness: 0.6,
  }), []))
  const flames = useDisposable(useMemo(() => new CandleFlameMaterial, []))
  return <group name='lobby-chandeliers'>
    {lobbyChandeliers.offsets.map((z, i) => <group key={z} name={`lobby-chandelier-${z}`} position={[0, lobbyChandeliers.y, z]}>
      <LobbyChandelier candles={candles} flames={flames} geometry={geometry} lamp={lamps[i]} />
    </group>)}
  </group>
}
