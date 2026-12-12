import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import vesperCeiling from '#src/lib/gallery/vesperCeiling.ts'
import VesperCeilingGeometry, {vesperCeilingCollision} from '#src/lib/gallery/VesperCeilingGeometry.ts'
import ArchitecturalPlasterMaterial from '#src/lib/materials/ArchitecturalPlasterMaterial.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import VaultGlassMaterial from '#src/lib/materials/VaultGlassMaterial.ts'
import {graphicsProfile, isHeavy} from '#src/lib/rendering/graphicsMode.ts'

const {curveDetail} = graphicsProfile

/**
 * A pierced bridge divides the Vesper’s coved ceiling into two glazed lanterns. They light the room from the sky instead of lamps.
 * Rendered inside the room’s group, at its middle.
 */
export default function VesperCeiling({size}: {
  size: readonly [number, number]
}) {
  const geometry = useDisposable(useMemo(() => new VesperCeilingGeometry(size, curveDetail), [size]))
  // Pale celadon plaster, so the daylight from the lantern carries across the coves down to the green walls.
  const plaster = useDisposable(useMemo(() => new ArchitecturalPlasterMaterial({
    baseColor: hsl.integer(141, 21, 79),
    heavy: isHeavy,
    roughness: 0.86,
  }), []))
  // The Lobby vault’s cast glass, divided into the same panes as the bars in front of it.
  const glass = useDisposable(useMemo(() => new VaultGlassMaterial({
    heavy: isHeavy,
    paneSize: [vesperCeiling.lantern.pane, vesperCeiling.lantern.pane],
  }), []))
  const collision = useMemo(() => vesperCeilingCollision(size), [size])
  return <group name='vesper-ceiling'>
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={collision} />
    </RigidBody>
    <mesh castShadow geometry={geometry.plaster} material={plaster} name='vesper-ceiling-plaster' receiveShadow />
    <mesh castShadow geometry={geometry.gilt} material={metal(metalFinishes.gold)} name='vesper-ceiling-gilding' receiveShadow />
    <mesh castShadow geometry={geometry.bars} material={metal(metalFinishes.glazingBronze)} name='vesper-lantern-bars' />
    <mesh castShadow geometry={geometry.bridge} material={metal(metalFinishes.verdigrisBronze)} name='vesper-lantern-bridge' receiveShadow />
    {/* The glass lets the sun through: only the framing and the bridge cast shadows. */}
    <mesh castShadow={false} geometry={geometry.glass} material={glass} name='vesper-lantern-glass' />
  </group>
}
