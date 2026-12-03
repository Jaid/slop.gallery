import type {Vec3} from '#src/lib/gallery/types.ts'

import {CuboidCollider} from '@react-three/rapier'

import Box from './primitives.tsx'

/** A visible block and its matching collider, inside a rigid body with automatic colliders disabled. */
export default function SolidBox({position, rotation, size, ...finish}: Pick<Parameters<typeof Box>[0], 'color' | 'map' | 'material' | 'metalness' | 'name' | 'roughness' | 'size'> & {
  position: Vec3
  rotation?: Vec3
}) {
  return <group position={position} rotation={rotation}>
    <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} />
    <Box {...finish} size={size} />
  </group>
}
