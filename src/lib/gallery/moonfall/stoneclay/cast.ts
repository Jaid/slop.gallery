import type {Recipe} from './recipe.ts'

import {MeshoptSimplifier} from 'meshoptimizer/simplifier'

import stoneBody from './body.ts'
import stoneField from './field.ts'
import stoneSurface from './surface.ts'

/** A stone in its own frame, lying flat at y = 0. Sizes in meters, volume in cubic meters. */
export type RockForm = Awaited<ReturnType<typeof cast>>

/** The physics and the rendering meet only at the field: the same cut blobs in the same frame, no collider made from triangles. */
export default async function cast(recipe: Recipe) {
  await MeshoptSimplifier.ready
  const field = stoneField(recipe)
  const {frame, ...body} = stoneBody(field, recipe)
  return {
    ...body,
    ...stoneSurface(field, frame),
  }
}
