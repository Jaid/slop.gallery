import type {FountainModelProps} from '#src/fountains/index.ts'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import Orbitable from '#component/Orbitable'
import MarbleFountainGeometry from '#src/fountains/marble/MarbleFountainGeometry.ts'
import MarbleFountainSpray from '#src/fountains/marble/MarbleFountainSpray.ts'
import MarbleFountainStoneMaterial from '#src/fountains/marble/MarbleFountainStoneMaterial.ts'
import MarbleFountainWaterMaterial from '#src/fountains/marble/MarbleFountainWaterMaterial.ts'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

/** The marble fountain’s model: its carved stone with its collider, its gilt fittings, its pools, its falling water and its spray. */
export default function MarbleFountainModel({id, position}: FountainModelProps) {
  const geometry = useDisposable(useMemo(() => new MarbleFountainGeometry, []))
  const collision = useMemo(() => colliderGeometry(geometry.stone), [geometry])
  const marble = useDisposable(useMemo(() => new MarbleFountainStoneMaterial({reflections: isHeavy}), []))
  const spray = useDisposable(useMemo(() => new MarbleFountainSpray, []))
  const pool = useDisposable(useMemo(() => new MarbleFountainWaterMaterial(false, isHeavy), []))
  const veils = useDisposable(useMemo(() => new MarbleFountainWaterMaterial(true, isHeavy), []))
  const streams = useDisposable(useMemo(() => new MarbleFountainWaterMaterial(true, isHeavy, {focusTransparency: true}), []))
  // Framed around the finial and the plinth’s reach, circling at a bench’s distance at most.
  return <Orbitable
    id={id} center={[0, 1.6, 0]} name={id} orbit={{
      radius: 2.8,
      minDistance: 3.4,
      maxDistance: 8,
      floorY: position[1],
    }} position={position} title='Fountain'
  >
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={collision} />
      <mesh castShadow geometry={geometry.stone} material={marble} name='fountain-carved-marble' receiveShadow />
      {/* The shared gold lives for the page, like on the chandeliers; it is borrowed, not disposed here. */}
      <mesh castShadow geometry={geometry.gilt} material={metal(metalFinishes.gold)} name='fountain-gilt-fittings' receiveShadow />
    </RigidBody>
    {/*
      The pools (transparent to three.js as soon as they transmit), the falling water and the spray all sort among the transparent parts, by the middles of their bounds, which stand one above the other: they would swap places whenever the camera tips across level.
      So they draw in a fixed order: the pools first, writing their depth, so the veils blend over them and vanish into them and the pools’ refraction only shows the marble under them, then the veils, then the jet and the arcs, then the drops, most of which fly in front of the water, around it or off its frayed foot.
      In inspection focus, the veils blur with the room they show through themselves, while the jet, the arcs and the drops stay sharp.
    */}
    <mesh geometry={geometry.pools} material={pool} name='fountain-pools' receiveShadow />
    <mesh geometry={geometry.veils} material={veils} name='fountain-veils' renderOrder={1} />
    <mesh geometry={geometry.streams} material={streams} name='fountain-streams' renderOrder={2} />
    <primitive object={spray} renderOrder={3} />
  </Orbitable>
}
