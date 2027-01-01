import type {FloorSize} from '#src/rooms/index.ts'
import type {Material, Object3D} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {PlaneGeometry} from 'three/webgpu'

import createCellFloor from '#src/lib/materials/cellFloor.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

const {mirrorReflections} = graphicsProfile

/** a floor over a rectangular floor plan */
export type FloorSlabProps = {
  /** the middle of the floor plan, in world meters */
  center: readonly [x: number, z: number]
  /** what its meshes’ names start with, like its room’s id */
  name: string
  size: FloorSize
}

/** how thick the slab under the floor is */
export const varnishedFloorSlab = 0.24
/** the top of the floor, a millimeter over its slab, which floors level with it share their mirror plane with */
export const varnishedFloorY = 0.001

/** A floor of the Sandbox’s rooms: a plane of the material, with the material’s mirror if it has one, on a dark slab with its collider. */
export function FloorSlab({center: [x, z], material, name, size: [width, depth]}: FloorSlabProps & {
  material: Material & {reflectionTarget?: Object3D | null}
}) {
  const geometry = useDisposable(useMemo(() => {
    const slab = new RoundedBoxGeometry(width, varnishedFloorSlab, depth, 2, 0.035)
    const plane = new PlaneGeometry(width, depth)
    return {
      slab,
      plane,
      dispose() {
        slab.dispose()
        plane.dispose()
      },
    }
  }, [depth, width]))
  const reflection = material.reflectionTarget
  return <>
    <RigidBody colliders={false} type='fixed'>
      <CuboidCollider args={[width / 2, varnishedFloorSlab / 2, depth / 2]} position={[x, -varnishedFloorSlab / 2, z]} />
    </RigidBody>
    <mesh castShadow geometry={geometry.slab} name={`${name}-floor-slab`} position={[x, -varnishedFloorSlab / 2, z]} receiveShadow>
      <meshStandardNodeMaterial color={hsl.integer(67, 8, 14)} roughness={0.8} />
    </mesh>
    <mesh geometry={geometry.plane} material={material} name={`${name}-floor`} position={[x, varnishedFloorY, z]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <Branch if={reflection}><primitive object={reflection!} /></Branch>
    </mesh>
  </>
}

/** The Cell’s floor over a rectangular floor plan: varnished walnut boards, mirroring the room through a blur, on a dark slab with its collider. */
export default function VarnishedFloor(props: FloorSlabProps) {
  const boards = useDisposable(useMemo(() => createCellFloor(mirrorReflections), []))
  return <FloorSlab {...props} material={boards} />
}
