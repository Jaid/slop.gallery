import type {Object3D} from 'three/webgpu'

import {repeat} from 'math'
import {uniform} from 'three/tsl'

/** how far a seed turns every piece’s value per whole number: the golden ratio, which keeps neighboring seeds far apart */
const goldenRatio = 0.61803398875
let environmentSeed = 0

/** What a layout’s `seed` adds to the number of each of its courses and blocks: enough to keep them positive for ±10 km, as hashes need, and little enough for floats to hold every one of them exactly, whatever the seed. */
export function layoutOffset(seed: number) {
  if (!Number.isInteger(seed)) {
    throw new RangeError('A layout’s seed needs to be a whole number.')
  }
  return 1_000_003 + repeat(seed * 7919, 1_000_003)
}

/** How far `seed` turns every piece’s value round its unit, from 0 to 1, exactly 0 for seed 0. */
export const seedTurn = (seed: number) => repeat(seed * goldenRatio, 1)

/**
 * Picks another figure for every wood on the page, like the seed a game’s world is built from: a whole number, 0 by default, added to every finish’s `seed` and every mesh’s own `userData.woodSeed`. It is read as each mesh is drawn, so it takes effect with the next frame and compiles nothing.
 */
export function setEnvironmentSeed(seed: number) {
  if (!Number.isInteger(seed)) {
    throw new RangeError('The environment’s seed needs to be a whole number.')
  }
  environmentSeed = seed
}

/** The seed a mesh adds of its own, its `userData.woodSeed`, which tells instances of one material apart, 0 by default. */
const meshSeed = (object: Object3D) => (object.userData as {woodSeed?: number}).woodSeed ?? 0

/**
 * How far the environment’s seed and the mesh’s own turn its pieces’ values, filled for every mesh as it is drawn: one program and one material for all of them, the value in the uniforms every mesh has of its own anyway.
 */
export const drawnSeedTurn = uniform(0).onObjectUpdate(({object}) => seedTurn(environmentSeed + (object ? meshSeed(object) : 0)))
