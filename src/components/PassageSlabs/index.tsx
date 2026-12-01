import type {FloorPolygon} from '#src/lib/gallery/floorPolygons.ts'
import type Passage from '#src/lib/gallery/passages/Passage.ts'
import type {Material} from 'three/webgpu'

import {ConvexHullCollider} from '@react-three/rapier'

import FloorSlab from '#component/FloorSlab'
import {slabHulls} from '#src/lib/gallery/floorPolygons.ts'

export const passageSlabDepth = 0.24

/** Level passage slabs inside their enclosing fixed body. Collision follows the footprint, independently of how many finishes divide the visible paving and which spans have vaulted ceilings. */
export default function PassageSlabs({passage, floors = passage.floors, paving, ceilings, material, pavingMaterial = material}: {
  ceilings: ReadonlyArray<FloorPolygon>
  floors?: ReadonlyArray<FloorPolygon>
  material: Material
  passage: Passage
  paving: ReadonlyArray<FloorPolygon>
  pavingMaterial?: Material
}) {
  const crown = passage.floorY + passage.height
  const bottom = passage.floorY - passageSlabDepth
  return <>
    {floors.flatMap(floor => slabHulls(floor, bottom, passage.floorY)).map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
    {passage.floors.flatMap(floor => slabHulls(floor, crown, crown + passageSlabDepth)).map((corners, i) => <ConvexHullCollider key={i} args={[corners]} />)}
    {ceilings.map((ceiling, i) => <FloorSlab key={i} bottom={crown} depth={passageSlabDepth} material={material} polygon={ceiling} />)}
    {paving.map((floor, i) => <FloorSlab key={i} bottom={bottom} depth={passageSlabDepth} material={pavingMaterial} polygon={floor} />)}
  </>
}
