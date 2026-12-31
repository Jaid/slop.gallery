import {CuboidCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {banquet} from '#src/lib/gallery/banquet.ts'

import plaster from './plaster.ts'
import PlasterMaterial from './PlasterMaterial.ts'

const {height, size: [width, depth]} = banquet

/** The Banquet’s ceiling of molded plaster, in the room’s frame. Whatever is thrown up at it bounces off just what it shows; the block over it stops what is too fast for that. It draws right behind the LED panes and before the walls it hides. */
export default function BanquetCeiling() {
  const {collision, geometry} = useMemo(plaster, [])
  useDisposable(geometry)
  const material = useDisposable(useMemo(() => new PlasterMaterial, []))
  return <>
    <mesh castShadow geometry={geometry} material={material} name='banquet-ceiling' receiveShadow renderOrder={-1} />
    <RigidBody colliders={false} type='fixed'>
      <CuboidCollider args={[width / 2, 0.15, depth / 2]} position={[0, height + 0.1, 0]} />
      <TrimeshCollider args={collision} />
    </RigidBody>
  </>
}
