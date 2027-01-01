import {ExtrudeGeometry, Path, Shape, Vector2} from 'three/webgpu'

type Outline = ReadonlyArray<readonly [x: number, z: number]>

/** A level slab over the outline in plan, convex or not, from `bottom` up by `thickness`, with holes through it, in the same frame as the plan. */
export default function floorSlabGeometry(outline: Outline, bottom: number, thickness: number, holes: ReadonlyArray<Outline> = []) {
  // The shape’s y is −z, so turning it down onto the plan maps it back onto z.
  const toShape = (points: Outline) => points.map(([x, z]) => new Vector2(x, -z))
  const shape = new Shape(toShape(outline))
  for (const hole of holes) {
    shape.holes.push(new Path(toShape(hole)))
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  })
  return geometry.rotateX(-Math.PI / 2).translate(0, bottom, 0)
}
