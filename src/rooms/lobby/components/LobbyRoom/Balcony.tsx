import type {Vec3} from '#src/lib/gallery/types.ts'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {BoxGeometry} from 'three/webgpu'

import Box from '#src/components/Scene/primitives.tsx'
import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony, lobbyBalconyDeck, lobbyBalconyGuard} from '#src/lib/gallery/lobbyBalcony.ts'
import lobbyVault, {vaultRibs} from '#src/lib/gallery/lobbyVault.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {TravertineFloorMaterial} from '#src/lib/materials/travertine/index.ts'

const {entryX, doorWidth, doorHeight, floorY, inner, northReturn, railHeight, thickness} = lobbyBalcony
const spans = lobbyBalconyGuard.slice(1).map(([x, z], index) => {
  const [a, b] = lobbyBalconyGuard[index]
  return {
    x: (a + x) / 2,
    z: (b + z) / 2,
    dx: x - a,
    dz: z - b,
    length: Math.hypot(x - a, z - b),
  }
})
const section = ({length, dx}: typeof spans[number], width: number, height: number, extra = 0): Vec3 => (dx ? [length + extra, height, width] : [width, height, length + extra])
const capWidth = 0.101
const southFaceZ = lobby.southZ - wallFace
const boxAt = (size: Vec3, position: Vec3) => {
  const box = new BoxGeometry(...size)
  return box.translate(...position)
}
/** World-space slabs and guards; their colliders cover the same continuous deck and open edge. */
export default function Balcony() {
  const {iron, handrail} = useDisposable(useMemo(guardGeometry, []))
  const stonework = useDisposable(useMemo(stoneworkGeometry, []))
  const stone = useDisposable(useMemo(() => new TravertineFloorMaterial({
    origin: [-lobby.width / 2, lobby.northZ],
    tile: 1.4,
    reflections: false,
    seed: 3,
  }), []))
  return <group name='lobby-balcony'>
    <RigidBody colliders={false} type='fixed'>
      {lobbyBalconyDeck.map(({center: [x, z], size: [width, depth]}) => <group key={x} position={[x, floorY - thickness / 2, z]}>
        <CuboidCollider args={[width / 2, thickness / 2, depth / 2]} />
        <Box material={stone} name='lobby-balcony-deck' size={[width, thickness, depth]} />
      </group>)}
      {spans.map((span, i) => <CuboidCollider key={i} args={section(span, 0.055, railHeight, 0.055).map(length => length / 2) as Vec3} position={[span.x, floorY + railHeight / 2, span.z]} />)}
    </RigidBody>
    <mesh castShadow geometry={stonework} material={stone} name='lobby-balcony-stonework' receiveShadow />
    <mesh castShadow geometry={iron} name='lobby-balcony-balusters' receiveShadow><meshStandardNodeMaterial color={hsl.integer(194, 11, 28)} metalness={0.57} roughness={0.38} /></mesh>
    <mesh castShadow geometry={handrail} name='lobby-balcony-handrail' receiveShadow><meshStandardNodeMaterial color={hsl.integer(54, 35, 38)} roughness={0.4} /></mesh>
    <mesh name='hallway-threshold' position={[entryX, floorY + 0.001, lobby.southZ]} receiveShadow rotation-x={-Math.PI / 2}><planeGeometry args={[doorWidth, 0.3]} /><meshStandardNodeMaterial color={hsl.integer(73, 16, 43)} metalness={0.48} roughness={0.55} /></mesh>
  </group>
}
/** Square iron balusters, with a larger post every few balusters and a continuous timber handrail. */
function guardGeometry() {
  const bars = lobbyBalconyGuard.map(([x, z]) => boxAt([0.074, railHeight - 0.04, 0.074], [x, floorY + (railHeight - 0.04) / 2, z]))
  const caps: Array<BoxGeometry> = []
  for (const span of spans) {
    const {x, z, dx, dz, length} = span
    // The return cap fills the intersections; the long caps butt against it instead of overlapping its top face.
    caps.push(boxAt(section(span, capWidth, 0.056, dx ? capWidth : -capWidth / 2), [x, floorY + railHeight - 0.028, z + (dx ? 0 : capWidth / 4)]))
    bars.push(boxAt(section(span, 0.036, 0.037), [x, floorY + 0.105, z]))
    const count = Math.ceil(length / 0.19)
    for (let i = 1; i < count; i++) {
      const f = i / count - 0.5
      const post = i % 6 === 0
      const width = post ? 0.054 : 0.019
      const bottom = post ? 0 : 0.105
      const height = railHeight - 0.046 - bottom
      bars.push(boxAt([width, height, width], [x + f * dx, floorY + bottom + height / 2, z + f * dz]))
    }
  }
  // The recessed iron rule dresses the exposed edge without thickening the stone deck.
  const fasciaY = floorY - thickness * 0.69
  bars.push(boxAt([2 * inner, 0.024, 0.026], [0, fasciaY, northReturn]))
  for (const x of [-inner, inner]) {
    bars.push(boxAt([0.026, 0.024, southFaceZ - northReturn - 0.013], [x, fasciaY, (southFaceZ + northReturn + 0.013) / 2]))
  }
  const iron = mergeParts(bars)
  const handrail = mergeParts(caps)
  return {
    iron,
    handrail,
    dispose() {
      iron.dispose()
      handrail.dispose()
    },
  }
}
/** Stone skirting and stepped corbels; they keep the same rhythm as the ribs overhead. */
function stoneworkGeometry() {
  const {radius, halfLength} = lobbyVault
  const midZ = (lobby.southZ + lobby.northZ) / 2
  const parts: Array<BoxGeometry> = []
  for (const side of [-1, 1]) {
    parts.push(boxAt([0.058, 0.12, halfLength * 2], [side * (radius - 0.018), floorY + 0.06, midZ]))
    for (const {z, wallArch} of vaultRibs()) {
      if (wallArch) {
        continue
      }
      for (const [index, reach] of [0.74, 0.49, 0.24].entries()) {
        parts.push(boxAt([reach, 0.15, 0.32 - 0.036 * index], [side * (radius + 0.014 - reach / 2), floorY - thickness - 0.15 * (index + 0.5), midZ + z]))
      }
    }
  }
  // A shallow casing on the Lobby face; the Hallway half of the throat is walnut.
  const frame = 0.076
  const faceZ = southFaceZ - 0.028
  for (const side of [-1, 1]) {
    parts.push(boxAt([frame, doorHeight, 0.058], [entryX + side * (doorWidth + frame) / 2, floorY + doorHeight / 2, faceZ]))
  }
  parts.push(boxAt([doorWidth + frame * 2, frame, 0.058], [entryX, floorY + doorHeight + frame / 2, faceZ]))
  return mergeParts(parts)
}
