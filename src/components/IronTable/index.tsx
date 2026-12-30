import type {IronTable as IronTableLayout} from '#src/lib/gallery/ironTable.ts'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {ironTableColliders} from '#src/lib/gallery/ironTable.ts'

import furnish from './furnish.ts'

/** An iron table under a slab of soapstone in the frame it stands in, its middle on the floor at the origin, running along x with its back toward +z; the `seed` cuts its slab from another part of the block. */
export default function IronTable({name, seed, table}: {
  name: string
  seed: number
  table: IronTableLayout
}) {
  const parts = useDisposable(useMemo(() => furnish(table, seed), [table, seed]))
  const colliders = useMemo(() => ironTableColliders(table, name), [table, name])
  return <RigidBody colliders={false} friction={0.65} name={name} type='dynamic'>
    {colliders.map(({center, mass, name: part, size}, index) => <CuboidCollider key={index} args={[size[0] / 2, size[1] / 2, size[2] / 2]} mass={mass} name={part} position={center} />)}
    <mesh castShadow geometry={parts.top} material={parts.stone} name={`${name}-top`} receiveShadow userData={{cut: parts.cut}} />
    <mesh castShadow geometry={parts.frame} material={parts.iron} name={`${name}-frame`} receiveShadow userData={{cut: parts.cut}} />
  </RigidBody>
}
