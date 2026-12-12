import type {PlankTable as PlankTableLayout} from '#src/lib/gallery/plankTable.ts'
import type {WoodFinish} from 'wood-materials'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import WoodMaterial from 'wood-materials'

import {plankTableColliders} from '#src/lib/gallery/plankTable.ts'
import PlankTableGeometry from '#src/lib/gallery/PlankTableGeometry.ts'

/** A table of planks in the frame it stands in, its middle on the floor at the origin and running along z, of oiled or lacquered wood, its grain drawn by the `seed`. */
export default function PlankTable({finish, name, seed, table}: {
  finish: WoodFinish
  name: string
  seed: number
  table: PlankTableLayout
}) {
  const geometry = useDisposable(useMemo(() => new PlankTableGeometry(table, seed), [seed, table]))
  const wood = useDisposable(useMemo(() => new WoodMaterial(finish), [finish]))
  return <group name={name}>
    <RigidBody colliders={false} type='fixed'>
      {plankTableColliders(table, name).map(({center, name: part, size}, index) => <CuboidCollider key={index} args={[size[0] / 2, size[1] / 2, size[2] / 2]} name={part} position={center} />)}
    </RigidBody>
    <mesh castShadow geometry={geometry.timber} material={wood} receiveShadow />
  </group>
}
