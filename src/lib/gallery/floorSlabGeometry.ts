import {ExtrudeGeometry, Shape, Vector2} from 'three/webgpu'

/** A level slab over the outline in plan, convex or not, from `bottom` up by `thickness`, in the same frame as the plan. */
export default function floorSlabGeometry(outline: ReadonlyArray<readonly [x: number, z: number]>, bottom: number, thickness: number) {
  // The shape’s y is −z, so turning it down onto the plan maps it back onto z.
  const shape = new Shape(outline.map(([x, z]) => new Vector2(x, -z)))
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  })
  return geometry.rotateX(-Math.PI / 2).translate(0, bottom, 0)
}
