import type {ColliderOptions} from './body.ts'
import type {Preset, Shape} from './presets.ts'
import type {Vec3} from 'math'
import type {StableRandomOptions} from 'stable-random'

import StableRandom from 'stable-random'

import measure, {colliderOf} from './body.ts'
import stoneField, {refine} from './field.ts'
import {presets} from './presets.ts'
import rollRecipe from './recipe.ts'
import stoneSurface from './surface.ts'

export type {Collider, ColliderOptions, LobeShape} from './body.ts'
export {type Preset, presets, type Shape} from './presets.ts'
export type {Mesh} from './surface.ts'

export type BlobRockOptions = Partial<Shape> & Pick<StableRandomOptions, 'id' | 'seed'> & {
  /** Longest side of the stone’s box in your units. Defaults to 1. */
  length?: number
  /** Starting values for the six shape controls. Defaults to meld. */
  preset?: Preset
}
export type MeshOptions = {
  /** Maximum number of triangles, not vertices. Defaults to 2048. */
  budget?: number
}

/** A seeded solid with its bottom at y = 0, centered in x and z. Its measurements and compound collider never depend on a render budget. */
export default class BlobRock {
  private readonly body
  private readonly field
  private readonly recipe

  constructor({seed, id, preset = 'meld', length = 1, ...overrides}: BlobRockOptions = {}) {
    if (!Object.hasOwn(presets, preset)) {
      throw new RangeError(`Unknown rock preset: ${preset}.`)
    }
    if (!(Number.isFinite(length) && length > 0)) {
      throw new RangeError('Length must be finite and positive.')
    }
    const shape = {
      ...presets[preset],
      ...overrides,
    }
    if (!Number.isInteger(shape.blobs) || shape.blobs < 1 || shape.blobs > 16) {
      throw new RangeError('Supply between 1 and 16 blobs.')
    }
    for (const key of ['facets', 'flatten', 'fusion', 'noise', 'spread'] as const) {
      const value = shape[key]
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        throw new RangeError(`${key} must be a percentage from 0 to 100.`)
      }
    }
    this.recipe = rollRecipe(new StableRandom({
      seed,
      id,
      // Any other warm-up turns every seed into another rock.
      warmup: 15,
    }), shape, length)
    this.field = stoneField(this.recipe)
    this.body = measure(this.field, this.recipe)
  }

  /** Width, height and depth, in the same units as length. */
  get size(): Vec3 {
    return [...this.body.size]
  }

  /** Volume of the union in cubic units, estimated before simplification. */
  get volume() {
    return this.body.volume
  }

  /** Rounded boxes measured separately from the surviving blobs. Does not build a mesh. */
  getCollider(options: ColliderOptions = {}) {
    return colliderOf(this.body, options)
  }

  /** A fresh indexed surface with transferable buffers. Sample more finely only when the base grid would underspend the budget. */
  getMesh({budget = 2048}: MeshOptions = {}) {
    if (!Number.isSafeInteger(budget) || budget < 4) {
      throw new RangeError('A closed surface needs a budget of at least four triangles.')
    }
    const {triangles, frame} = this.body
    if (budget <= triangles) {
      return stoneSurface(this.field, frame, budget)
    }
    // Surface area scales quadratically. Leave a little room for simplification, but cap the working grid for arbitrarily large budgets.
    const fine = refine(this.recipe, this.field, frame, this.body.size, Math.sqrt(1.12 * budget / triangles))
    return stoneSurface(fine.grid, fine.frame, budget)
  }
}
