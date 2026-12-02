import type {FloorPolygon} from './floorPolygons.ts'

import {ExtrudeGeometry, Path, Shape, Vector2} from 'three/webgpu'

const points = (outline: FloorPolygon) => outline.map(([x, z]) => new Vector2(x, -z))

/** An extruded level slab, including any openings, in the same frame as the plan and elevations. */
export default function floorSlabGeometry(outline: FloorPolygon, bottom: number, thickness: number, holes: ReadonlyArray<FloorPolygon> = []) {
  const shape = new Shape(points(outline))
  shape.holes = holes.map(hole => new Path(points(hole)))
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  })
  return geometry.rotateX(-Math.PI / 2).translate(0, bottom, 0)
}
