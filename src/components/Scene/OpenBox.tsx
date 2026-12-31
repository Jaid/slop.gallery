import type SolidBox from './SolidBox.tsx'

import {CuboidCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {BoxGeometry} from 'three/webgpu'

/** A {@link SolidBox} drawn without its top, for a covering that lies on it to draw instead; its collider is whole. */
export default function OpenBox({position, size, color, map, roughness = 0.7, name}: Pick<Parameters<typeof SolidBox>[0], 'color' | 'map' | 'name' | 'position' | 'roughness' | 'size'>) {
  const [width, height, depth] = size
  const sides = useDisposable(useMemo(() => {
    const box = new BoxGeometry(width, height, depth)
    const normal = box.getAttribute('normal')
    box.setIndex([...box.index!.array].filter(i => normal.getY(i) !== 1))
    box.clearGroups()
    return box
  }, [depth, height, width]))
  return <group position={position}>
    <CuboidCollider args={[width / 2, height / 2, depth / 2]} />
    <mesh castShadow geometry={sides} name={name} receiveShadow><meshStandardNodeMaterial color={color} map={map} roughness={roughness} /></mesh>
  </group>
}
