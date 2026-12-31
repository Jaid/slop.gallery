import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {antechamberSize, stairHalls} from '#src/lib/gallery/antechamber.ts'
import {floorThickness} from '#src/lib/gallery/floors.ts'
import floorSlabGeometry from '#src/lib/gallery/floorSlabGeometry.ts'
import FossilLimestoneMaterial from '#src/lib/materials/antechamber/FossilLimestoneMaterial.ts'

const [x, z] = antechamberSize.map(length => length / 2)
const {size: [hallWidth, hallDepth]} = stairHalls.east
const end = x + hallWidth
const side = hallDepth / 2
/** the floor of the room and of the hall on either side, round it in plan */
const outline = [
  [-x, -z],
  [x, -z],
  [x, -side],
  [end, -side],
  [end, side],
  [x, side],
  [x, z],
  [-x, z],
  [-x, side],
  [-end, side],
  [-end, -side],
  [-x, -side],
] as const

/** The floor of the Antechamber and both of its stair halls as one slab, whose joints and inlays run on through the arches. The halls bring colliders of their own along with their ceilings. */
export default function Pavement() {
  const geometry = useDisposable(useMemo(() => floorSlabGeometry(outline, -floorThickness, floorThickness), []))
  const limestone = useDisposable(useMemo(() => new FossilLimestoneMaterial, []))
  return <RigidBody colliders={false} type='fixed'>
    <CuboidCollider args={[x, floorThickness / 2, z]} position={[0, -floorThickness / 2, 0]} />
    <mesh castShadow geometry={geometry} material={limestone} name='antechamber-floor-slab' receiveShadow />
  </RigidBody>
}
