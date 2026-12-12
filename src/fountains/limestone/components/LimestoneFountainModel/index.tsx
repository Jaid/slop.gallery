import type {FountainModelProps} from '#src/fountains/index.ts'

import {RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import Orbitable from '#component/Orbitable'
import LimestoneFountainGeometry from '#src/fountains/limestone/LimestoneFountainGeometry.ts'
import LimestoneFountainMist from '#src/fountains/limestone/LimestoneFountainMist.ts'
import LimestoneFountainSpray from '#src/fountains/limestone/LimestoneFountainSpray.ts'
import LimestoneFountainStoneMaterial from '#src/fountains/limestone/LimestoneFountainStoneMaterial.ts'
import LimestoneFountainWaterMaterial from '#src/fountains/limestone/LimestoneFountainWaterMaterial.ts'
import waterEnvironment from '#src/fountains/limestone/sharedWaterEnvironment.ts'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

/** The limestone fountain’s model: its carved stone with its collider, its gilt nozzles, finial and inlay, its pools, its falling water, its spray and its mist. */
export default function LimestoneFountainModel({id, position}: FountainModelProps) {
  const geometry = useDisposable(useMemo(() => new LimestoneFountainGeometry, []))
  const collision = useMemo(() => colliderGeometry(geometry.stone), [geometry])
  const stone = useDisposable(useMemo(() => new LimestoneFountainStoneMaterial, []))
  const gilt = metal(metalFinishes.gold)
  const spray = useDisposable(useMemo(() => new LimestoneFountainSpray, []))
  const mist = useDisposable(useMemo(() => new LimestoneFountainMist, []))
  const pool = useDisposable(useMemo(() => new LimestoneFountainWaterMaterial(false, isHeavy, {
    environment: waterEnvironment,
    focusTransparency: true,
  }), []))
  const veils = useDisposable(useMemo(() => new LimestoneFountainWaterMaterial(true, isHeavy, {environment: waterEnvironment}), []))
  const streams = useDisposable(useMemo(() => new LimestoneFountainWaterMaterial(true, isHeavy, {
    environment: waterEnvironment,
    focusTransparency: true,
  }), []))
  // Framed around the crown of the jet and the basin’s reach, circling at a bench’s distance at most.
  return <Orbitable
    id={id} center={[0, 2.5, 0]} name={id} orbit={{
      radius: 2.9,
      minDistance: 4.2,
      maxDistance: 11,
      floorY: position[1],
    }} position={position} title='Fountain'
  >
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={collision} />
      <mesh castShadow geometry={geometry.stone} material={stone} name='fountain-carved-stone' receiveShadow />
      <mesh castShadow geometry={geometry.gilt} material={gilt} name='fountain-gilt-bronze' receiveShadow />
    </RigidBody>
    {/*
      The pools, the falling water, the spray and the mist are all transparent and write no depth, and three.js sorts them by the middles of their bounds, which stand one above the other: they would swap places whenever the camera tips across level.
      So they draw in a fixed order, from what lies behind to what hangs in front: the pools, then the veils, then the jets, then the drops flying round them, then the mist drifting over everything.
      In inspection focus, the veils blur with the room they show through themselves, while the pools, the jets and the drops stay sharp.
    */}
    <mesh geometry={geometry.pools} material={pool} name='fountain-pools' receiveShadow />
    <mesh geometry={geometry.veils} material={veils} name='fountain-veils' renderOrder={1} />
    <mesh geometry={geometry.streams} material={streams} name='fountain-streams' renderOrder={2} />
    <primitive object={spray} renderOrder={3} />
    <primitive object={mist} renderOrder={4} />
  </Orbitable>
}
