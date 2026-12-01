import {RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import FloorSlab from '#component/FloorSlab'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {corridorHallFloor} from '#src/lib/gallery/corridor.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'

import {meridian, meridianStations} from '../../lib/meridian.ts'
import MeridianGeometry from '../../lib/MeridianGeometry.ts'
import {meridianFloorMaterial, meridianVaultMaterial} from '../../lib/meridianMaterials.ts'
import MeridianSign from './MeridianSign.tsx'

export default function Meridian() {
  const geometry = useDisposable(useMemo(() => new MeridianGeometry, []))
  const finishes = useDisposable(useMemo(() => {
    const floor = meridianFloorMaterial()
    const vault = meridianVaultMaterial()
    const iron = lightIndoors(new MeshStandardNodeMaterial({
      color: '#28434a',
      metalness: 0.37,
      roughness: 0.38,
      envMapIntensity: 0.35,
    }))
    const brass = lightIndoors(new MeshStandardNodeMaterial({
      color: '#bd945b',
      metalness: 0.7,
      roughness: 0.29,
      envMapIntensity: 0.5,
    }))
    const enamel = lightIndoors(new MeshStandardNodeMaterial({
      color: '#254d50',
      metalness: 0.18,
      roughness: 0.33,
    }))
    const opal = lightIndoors(new MeshStandardNodeMaterial({
      color: '#ffe6bc',
      emissive: '#ffcb8c',
      emissiveIntensity: 1.45,
      roughness: 0.3,
    }))
    return {
      floor,
      vault,
      iron,
      brass,
      enamel,
      opal,
      dispose() {
        for (const material of [floor, vault, iron, brass, enamel, opal]) {
          material.dispose()
        }
      },
    }
  }, []))
  const colliders = useMemo(() => [geometry.shell, geometry.ribs, geometry.casing, geometry.dial, geometry.windowSlip].map(colliderGeometry), [geometry])
  return <group name='meridian'>
    <RigidBody colliders={false} type='fixed'>
      {colliders.map((args, index) => <TrimeshCollider key={index} args={args} />)}
      <mesh castShadow geometry={geometry.shell} material={finishes.vault} name='meridian-coffered-vault' receiveShadow />
      <mesh castShadow geometry={geometry.ribs} material={finishes.iron} name='meridian-vault-ribs' receiveShadow />
      <mesh castShadow geometry={geometry.casing} material={finishes.brass} name='meridian-window-casing' receiveShadow />
      <mesh geometry={geometry.windowSlip} material={finishes.enamel} name='meridian-window-slip' receiveShadow />
      <mesh geometry={geometry.dial} material={finishes.enamel} name='meridian-survey-dial' receiveShadow />
    </RigidBody>
    {/* The continuous passage still owns the collision surface below the terrazzo. */}
    <FloorSlab bottom={meridian.floorY - 0.24} depth={0.24} material={finishes.floor} name='meridian-terrazzo' polygon={corridorHallFloor} />
    <mesh geometry={geometry.beads} material={finishes.brass} name='meridian-brasswork' receiveShadow />
    <mesh geometry={geometry.fixtures} material={finishes.iron} name='meridian-ironwork' receiveShadow />
    <mesh geometry={geometry.opals} material={finishes.opal} name='meridian-opal-glass' />
    {meridianStations.map(station => <MeridianSign key={station.bay.number} station={station} />)}
  </group>
}
