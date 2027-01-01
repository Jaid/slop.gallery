import type {Material} from 'three/webgpu'

import {ConvexHullCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {slabHulls} from '#src/lib/gallery/floorPolygons.ts'
import {salonDeckPieces, salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import {limestone} from '#src/lib/materials/LimestoneMaterial.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import MezzanineGeometry from './MezzanineGeometry.ts'
import MezzanineTerrazzoMaterial from './MezzanineTerrazzoMaterial.ts'

const {floorY, soffitY} = salonMezzanine
/** the deck’s convex pieces as hulls, none reaching too far to hold a player’s capsule level */
const deckHulls = salonDeckPieces.flatMap(piece => slabHulls(piece, soffitY, floorY))

/** The upper story’s floor round its well with the ceiling under it and the guard along its edge. In the room’s coordinates. */
export default function SalonMezzanine({stucco}: {
  /** the lantern’s, which the ceiling below continues */
  stucco: Material
}) {
  const geometry = useDisposable(useMemo(() => new MezzanineGeometry, []))
  const {curb, deck, gilt, guard} = geometry
  const collision = useMemo(() => [geometry.stucco, curb, guard.frame, guard.handrail, guard.shells].map(colliderGeometry), [curb, geometry, guard])
  const terrazzo = useDisposable(useMemo(() => new MezzanineTerrazzoMaterial, []))
  return <RigidBody colliders={false} name='salon-mezzanine' type='fixed'>
    {deckHulls.map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
    {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
    <mesh castShadow geometry={deck} material={terrazzo} name='salon-mezzanine-deck' receiveShadow />
    <mesh castShadow geometry={curb} material={limestone()} name='salon-mezzanine-curb' receiveShadow />
    <mesh castShadow geometry={geometry.stucco} material={stucco} name='salon-ceiling' receiveShadow />
    <mesh castShadow geometry={gilt} material={metal(metalFinishes.gold)} name='salon-ceiling-gilding' receiveShadow />
    <mesh castShadow geometry={guard.frame} material={metal(metalFinishes.balconyIron)} name='salon-guard' receiveShadow />
    <mesh castShadow geometry={guard.handrail} material={metal(metalFinishes.bronze)} name='salon-guard-handrail' receiveShadow />
    <mesh castShadow geometry={guard.shells} material={metal(metalFinishes.gold)} name='salon-guard-shells' receiveShadow />
  </RigidBody>
}
