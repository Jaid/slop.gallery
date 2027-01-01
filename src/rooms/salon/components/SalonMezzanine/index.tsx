import type {Material} from 'three/webgpu'

import {ConvexHullCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {slabHulls} from '#src/lib/gallery/floorPolygons.ts'
import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import MezzanineGeometry from './MezzanineGeometry.ts'
import OctagonPaving from './OctagonPaving.ts'

const {pieces, soffitY, floorY} = salonMezzanine
const hulls = pieces.flatMap(piece => slabHulls(piece, soffitY, floorY))

/** Convex floor pieces for a level footing. The rail and the moldings underneath use their actual surfaces, leaving the spaces between the bars open. */
export default function SalonMezzanine({stucco}: {stucco: Material}) {
  const geometry = useDisposable(useMemo(() => new MezzanineGeometry, []))
  const paving = useDisposable(useMemo(() => new OctagonPaving, []))
  const collision = useMemo(() => [geometry.iron, geometry.gilt, geometry.plaster].map(colliderGeometry), [geometry])
  return <RigidBody colliders={false} name='salon-mezzanine' type='fixed'>
    {hulls.map((points, i) => <ConvexHullCollider key={i} args={[points]} />)}
    {collision.map((args, i) => <MeshSurfaceCollider key={i} args={args} />)}
    <mesh castShadow geometry={geometry.deck} material={paving} name='salon-promenade' receiveShadow />
    <mesh castShadow geometry={geometry.plaster} material={stucco} name='salon-soffit' receiveShadow />
    <mesh castShadow geometry={geometry.iron} material={metal(metalFinishes.balconyIron)} name='salon-grille' receiveShadow />
    <mesh castShadow geometry={geometry.gilt} material={metal(metalFinishes.gold)} name='salon-handrail' receiveShadow />
  </RigidBody>
}
