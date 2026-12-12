import type {IronTable as IronTableLayout} from '#src/lib/gallery/ironTable.ts'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {ironTableColliders} from '#src/lib/gallery/ironTable.ts'
import IronTableGeometry from '#src/lib/gallery/IronTableGeometry.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import SoapstoneMaterial from '#src/lib/materials/SoapstoneMaterial.ts'

/** An iron table under a slab of soapstone in the frame it stands in, its middle on the floor at the origin, running along x with its back toward +z; the `seed` cuts its slab from another part of the block. */
export default function IronTable({name, seed, table}: {
  name: string
  seed: number
  table: IronTableLayout
}) {
  const geometry = useDisposable(useMemo(() => new IronTableGeometry(table), [table]))
  const colliders = useMemo(() => ironTableColliders(table, name), [table, name])
  const stone = useDisposable(useMemo(() => new SoapstoneMaterial({seed}), [seed]))
  return <RigidBody colliders={false} friction={0.65} name={name} type='dynamic'>
    {colliders.map(({center, mass, name: part, size}, index) => <CuboidCollider key={index} args={[size[0] / 2, size[1] / 2, size[2] / 2]} mass={mass} name={part} position={center} />)}
    <mesh castShadow geometry={geometry.top} material={stone} name={`${name}-top`} receiveShadow />
    <mesh castShadow geometry={geometry.frame} material={metal(metalFinishes.tableIron)} name={`${name}-frame`} receiveShadow />
  </RigidBody>
}
