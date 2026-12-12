import type LobbyChandelierGeometry from '#src/lib/gallery/LobbyChandelierGeometry.ts'
import type {Material} from 'three/webgpu'

import {BallCollider, CapsuleCollider, ConvexHullCollider, CylinderCollider} from '@react-three/rapier'

import SwingingFixture from '#component/SwingingFixture'
import {lobbyChandelierStemRadius} from '#src/lib/gallery/LobbyChandelierGeometry.ts'
import {lobbyChandeliers} from '#src/lib/gallery/lobbyVault.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import {lobbyChandelierPhysics as physics} from '#src/lib/physics/lobbyChandelier.ts'

/**
 * One of the Lobby’s great chandeliers, its hub over its parent’s origin, carrying the lamp with the global id `lamp` along, which hangs below the hub to reach past the candle ring.
 * It swings from the gilt boss under the vault like the Sienna’s from its canopy, rod and all, wherever anything thrown strikes it: an arm, a ring, a hub or one of the orbs on the rod. The spaces between the arms stay open.
 */
export default function LobbyChandelier({candles, flames, geometry, lamp}: {
  candles: Material
  flames: Material
  /** shared by all of them, as they are all alike */
  geometry: LobbyChandelierGeometry
  lamp: string
}) {
  return <>
    <mesh geometry={geometry.mount} material={metal(metalFinishes.gold)} name='lobby-chandelier-boss' />
    <SwingingFixture angularDamping={physics.angularDamping} lamp={lamp} light={[0, lobbyChandeliers.lightY - lobbyChandeliers.y, 0]} linearDamping={physics.linearDamping} pivot={[0, geometry.pivot, 0]}>
      <CylinderCollider args={[geometry.stem.halfHeight, lobbyChandelierStemRadius]} mass={physics.stemMass} position={[0, geometry.stem.y, 0]} />
      {geometry.orbs.map(({radius, y}) => <BallCollider key={y} args={[radius]} mass={physics.orbMass} position={[0, y, 0]} />)}
      <ConvexHullCollider args={[geometry.bellCollider]} mass={physics.bellMass} />
      {geometry.hubs.map(({halfHeight, radius, y}, i) => <CapsuleCollider key={y} args={[halfHeight, radius]} mass={physics.hubMasses[i]} position={[0, y, 0]} />)}
      <ConvexHullCollider args={[geometry.pendantCollider]} mass={physics.pendantMass} />
      {geometry.armColliders.map((vertices, i) => <ConvexHullCollider key={i} args={[vertices]} mass={physics.armMass} restitution={0.15} />)}
      {geometry.ringColliders.map((vertices, i) => <ConvexHullCollider key={`ring-${i}`} args={[vertices]} mass={physics.ringMass} restitution={0.15} />)}
      <mesh geometry={geometry.gilt} material={metal(metalFinishes.gold)} name='lobby-chandelier-gilt' />
      <mesh geometry={geometry.candles} material={candles} name='lobby-chandelier-candles' />
      <mesh geometry={geometry.flames} material={flames} name='lobby-chandelier-flames' renderOrder={1} />
    </SwingingFixture>
  </>
}
