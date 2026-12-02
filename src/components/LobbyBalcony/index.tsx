import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Material} from 'three/webgpu'

import {CapsuleCollider, CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {ExtrudeGeometry, MeshStandardNodeMaterial, Shape} from 'three/webgpu'

import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import lobbyBalcony from '#src/lib/gallery/lobbyBalcony.ts'
import PolylineTubeGeometry from '#src/lib/gallery/railings/PolylineTubeGeometry.ts'
import RailingPath from '#src/lib/gallery/railings/RailingPath.ts'

const {casing, corbels, door, edgeX, floorY, northZ, railing, southZ, thickness, wallX} = lobbyBalcony
/** the middle of the wall the balcony runs along, which its slab reaches back to, closing the plane between the wall below and the attic over it */
const backX = wallX - 0.105
const length = southZ - northZ
const middleZ = (northZ + southZ) / 2
const railX = edgeX - railing.inset
/** the front of the casing round the doorway in the south lunette */
const casingZ = southZ - 0.105 - casing.depth
/** where the railing ends: on a post just off the north wall and one just off the doorway’s casing */
const railEnds = [northZ + 0.06, casingZ - 0.06] as const
/** the posts, about two meters apart from one end of the railing to the other */
const postCount = Math.round((railEnds[1] - railEnds[0]) / RailingPath.postSpacing)
const posts = Array.from({length: postCount + 1}, (_, i) => railEnds[0] + (railEnds[1] - railEnds[0]) * i / postCount)
/** the balusters between the posts, evenly spaced in every bay */
const balusters = posts.slice(1).flatMap((z, i) => {
  const count = Math.round((z - posts[i]) / railing.baluster.spacing)
  return Array.from({length: count - 1}, (_, j) => posts[i] + (z - posts[i]) * (j + 1) / count)
})
/** a rail along the open edge at the height over the floor, from one end post to the other */
const rail = (height: number) => new RailingPath(railEnds.map(z => ({
  ground: [railX, floorY, z],
  height,
})))
const balusterHeight = railing.height - railing.footHeight
/** the height of the corbels, from the cornice they stand on to the slab they carry */
const corbelHeight = floorY - thickness - corbels.bottom
/**
 * A corbel’s side, x out of the wall’s face and y up from the cornice: a narrow foot on the cornice, sweeping out in a cavetto to a block under the slab, which it carries most of the way to its edge.
 */
const corbelProfile = () => {
  const shape = new Shape
  shape.moveTo(-0.02, 0)
  shape.lineTo(0.12, 0)
  shape.quadraticCurveTo(0.16, corbelHeight * 0.72, corbels.reach, corbelHeight * 0.78)
  shape.lineTo(corbels.reach, corbelHeight)
  shape.lineTo(-0.02, corbelHeight)
  shape.closePath()
  return shape
}
/** the stone casing round the doorway out of the Hallway, on the lunette’s face: its two jambs and its lintel */
const casingMiddle = casingZ + casing.depth / 2
const doorCasing: Array<{
  position: Vec3
  size: Vec3
}> = [
  ...[-1, 1].map(side => ({
    position: [door.x + side * (door.width + casing.width) / 2, floorY + (door.height + casing.width) / 2, casingMiddle] satisfies Vec3,
    size: [casing.width, door.height + casing.width, casing.depth] satisfies Vec3,
  })),
  {
    position: [door.x, floorY + door.height + casing.width / 2, casingMiddle],
    size: [door.width, casing.width, casing.depth],
  },
]

/**
 * The balcony along the Lobby’s west attic, in the museum’s meters: a stone slab on corbels standing on the wall’s cornice, from the north wall all the way to the doorway out of the Hallway in the south lunette, guarded by a bronze balustrade along its open edge: a handrail and a foot rail between posts, with slender balusters between them.
 * `stone` is the travertine of the walls’ trim; the railing is painted bronze like the vault’s glazing bars.
 */
export default function LobbyBalcony({stone}: {
  stone: Material
}) {
  const bronze = useDisposable(useMemo(() => new MeshStandardNodeMaterial({
    color: hsl.integer(72, 31, 33),
    metalness: 0.5,
    roughness: 0.5,
  }), []))
  const rails = useMemo(() => [rail(railing.height), rail(railing.footHeight)], [])
  const tubes = useDisposable(useMemo(() => {
    const geometries = rails.map(path => new PolylineTubeGeometry(path.points, path.radius, 12))
    return {
      geometries,
      dispose: () => {
        for (const geometry of geometries) {
          geometry.dispose()
        }
      },
    }
  }, [rails]))
  const corbel = useDisposable(useMemo(() => {
    const geometry = new ExtrudeGeometry(corbelProfile(), {
      depth: corbels.width,
      bevelEnabled: false,
      curveSegments: 12,
    })
    return geometry.translate(0, 0, -corbels.width / 2)
  }, []))
  const [handrail] = rails
  return <group name='lobby-balcony'>
    <RigidBody colliders={false} type='fixed'>
      <CuboidCollider args={[(edgeX - backX) / 2, thickness / 2, length / 2]} position={[(backX + edgeX) / 2, floorY - thickness / 2, middleZ]} />
      {rails.flatMap((path, index) => path.segments.map((segment, i) => <CapsuleCollider key={`${index}-${i}`} args={[segment.halfLength, path.radius]} position={segment.position} quaternion={segment.rotation} />))}
      {posts.map(z => <CuboidCollider key={z} args={[handrail.postRadius, railing.height / 2, handrail.postRadius]} position={[railX, floorY + railing.height / 2, z]} />)}
      {/* The balusters stand too close for anything to pass between them, so one thin panel stops whatever comes at them. */}
      <CuboidCollider args={[railing.baluster.radius, balusterHeight / 2, (railEnds[1] - railEnds[0]) / 2]} position={[railX, floorY + railing.footHeight + balusterHeight / 2, (railEnds[0] + railEnds[1]) / 2]} />
    </RigidBody>
    <StaticBatch name='lobby-balcony-stone'>
      <mesh castShadow material={stone} name='lobby-balcony-slab' position={[(backX + edgeX) / 2, floorY - thickness / 2, middleZ]} receiveShadow><boxGeometry args={[edgeX - backX, thickness, length]} /></mesh>
      {/* A bead along the top of the fascia, standing proud of it. */}
      <mesh castShadow material={stone} name='lobby-balcony-nosing' position={[edgeX + 0.025, floorY - 0.04, middleZ]} receiveShadow><boxGeometry args={[0.05, 0.08, length - 0.002]} /></mesh>
      {/* One under every post, standing on the cornice. */}
      {posts.map(z => <mesh key={z} castShadow geometry={corbel} material={stone} name='lobby-balcony-corbel' position={[wallX, corbels.bottom, z]} receiveShadow />)}
      {doorCasing.map(({position, size}, i) => <mesh key={i} castShadow material={stone} name='lobby-balcony-door-casing' position={position} receiveShadow><boxGeometry args={size} /></mesh>)}
    </StaticBatch>
    <StaticBatch name='lobby-balcony-railing'>
      {tubes.geometries.map((geometry, i) => <mesh key={i} castShadow geometry={geometry} material={bronze} name='lobby-balcony-rail' receiveShadow />)}
      {posts.map(z => <mesh key={z} castShadow material={bronze} name='lobby-balcony-post' position={[railX, floorY + railing.height / 2, z]} receiveShadow><cylinderGeometry args={[handrail.postRadius, handrail.postRadius, railing.height, 12]} /></mesh>)}
      {balusters.map(z => <mesh key={z} castShadow material={bronze} name='lobby-balcony-baluster' position={[railX, floorY + railing.footHeight + balusterHeight / 2, z]}><cylinderGeometry args={[railing.baluster.radius, railing.baluster.radius, balusterHeight, 6]} /></mesh>)}
    </StaticBatch>
  </group>
}
