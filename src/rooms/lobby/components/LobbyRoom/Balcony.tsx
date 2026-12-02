import type {BufferGeometry, Material} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {BoxGeometry, TorusGeometry} from 'three/webgpu'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import Box from '#src/components/Scene/primitives.tsx'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {wallFace, wallTop} from '#src/lib/gallery/architectureDimensions.ts'
import {balconyEdge, balconySlabs, balconyWidth, upperFloorY} from '#src/lib/gallery/hallway.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {mergeParts} from '#src/lib/geometry.ts'

const thickness = upperFloorY - wallTop
/** One open gallery rail. A row of bronze eyes between the upper bars echoes the roundels overhead. Its welded collider leaves the same openings as the ironwork. */
function makeRail(length: number) {
  const parts: Array<BufferGeometry> = []
  const box = (x: number, y: number, width: number, height: number, depth: number) => {
    const bar = new BoxGeometry(width, height, depth)
    parts.push(bar.translate(x, y, 0))
  }
  box(0, 0.13, length, 0.06, 0.062)
  box(0, 0.75, length, 0.036, 0.056)
  box(0, 1, length, 0.064, 0.09)
  const bays = Math.ceil(length / 1.65)
  const pitch = length / bays
  const eye = new TorusGeometry(0.1, 0.012, 5, 24)
  for (let i = 0; i < bays; i++) {
    const left = -length / 2 + i * pitch
    for (let j = 0; j < 5; j++) {
      const x = left + j * pitch / 5
      if (i || j) {
        const major = j === 0
        box(x, major ? 0.484 : 0.446, major ? 0.06 : 0.024, major ? 0.968 : 0.572, major ? 0.075 : 0.032)
      }
      parts.push(eye.clone().translate(x + pitch / 10, 0.868, 0))
    }
  }
  eye.dispose()
  const geometry = mergeParts(parts)
  return {
    geometry,
    collider: colliderGeometry(geometry),
    dispose: () => geometry.dispose(),
  }
}
const inset = 0.105
const cornerX = balconyEdge + inset
const cornerZ = lobby.southZ - balconyWidth + inset
const pierWidth = 0.22
const railStart = lobby.northZ + wallFace
const railEnd = cornerZ - pierWidth / 2
/** A U of cantilevered stone at the landing level. Coordinates are in the gallery’s frame. */
export default function Balcony({stone}: {stone: Material}) {
  // Both wings use the very same ironwork and collision data, just placed on opposite sides of the well.
  const sideRail = useDisposable(useMemo(() => makeRail(railEnd - railStart), []))
  const endRail = useDisposable(useMemo(() => makeRail(2 * cornerX - pierWidth), []))
  return <RigidBody colliders={false} name='lobby-balcony' type='fixed'>
    {balconySlabs.map(({center: [x, z], size: [width, depth]}, index) => <group key={index} position={[x, upperFloorY - thickness / 2, z]}>
      <CuboidCollider args={[width / 2, thickness / 2, depth / 2]} />
      <Box material={stone} size={[width, thickness, depth]} />
    </group>)}
    <group position-y={upperFloorY}>
      {[-1, 1].map(side => <group key={side} position-x={side * cornerX}>
        <group position-z={(railStart + railEnd) / 2} rotation-y={Math.PI / 2}><Rail rail={sideRail} /></group>
        <CuboidCollider args={[pierWidth / 2, 0.54, pierWidth / 2]} position={[0, 0.54, cornerZ]} />
        <Box material={stone} position={[0, 0.54, cornerZ]} size={[pierWidth, 1.08, pierWidth]} />
      </group>)}
      <group position-z={cornerZ}><Rail rail={endRail} /></group>
    </group>
  </RigidBody>
}

function Rail({rail}: {rail: ReturnType<typeof makeRail>}) {
  return <>
    <MeshSurfaceCollider args={rail.collider} />
    <mesh castShadow geometry={rail.geometry} name='lobby-balcony-ironwork' receiveShadow><meshStandardNodeMaterial color={hsl.integer(159, 22, 32)} metalness={0.55} roughness={0.38} /></mesh>
  </>
}
