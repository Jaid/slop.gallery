import {ExtrudeGeometry, Path, Shape, Vector2} from 'three/webgpu'

type Outline = ReadonlyArray<readonly [x: number, z: number]>
const points = (outline: Outline) => outline.map(([x, z]) => new Vector2(x, -z))

/** A level slab over the outline in plan, convex or not, from `bottom` up by `thickness`, in the same frame as the plan. */
export default function floorSlabGeometry(outline: Outline, bottom: number, thickness: number, holes: ReadonlyArray<Outline> = []) {
  // The shape’s y is −z, so turning it down onto the plan maps it back onto z.
  const shape = new Shape(points(outline))
  for (const hole of holes) {
    shape.holes.push(new Path(points(hole)))
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  })
  return geometry.rotateX(-Math.PI / 2).translate(0, bottom, 0)
}
