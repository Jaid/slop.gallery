import type {Vec3} from '../types.ts'

import {mulberry32} from 'math/random'

import {moonfallCrater} from './config.ts'
import {craterTerrain} from './CraterTerrain.ts'

/** a block of ejecta lying in the crater, fixed to its ground: an icosahedron `size` meters out to its corners, then stretched by `scale` along its axes, turned around y and z by `turn` and moved to `position`, in the crater’s own frame */
export type EjectaBlock = {
  position: Vec3
  scale: Vec3
  size: number
  turn: readonly [y: number, z: number]
}

/** how many blocks the scatter draws, and the one of them it leaves out: the boulder on the east rim, after its draws, so the rest of the scatter stays in place */
const draws = 210
const omitted = 190
function scatter() {
  const blocks: Array<EjectaBlock> = []
  const randomState = mulberry32.create(907)
  const random = () => mulberry32.sample(randomState)
  for (let i = 0; i < draws; i++) {
    const angle = random() * Math.PI * 2
    const r = Math.sqrt(random()) * (moonfallCrater.radius - 0.45)
    const x = Math.cos(angle) * r
    const z = Math.sin(angle) * r
    const size = 0.065 + random() ** 3 * 0.42
    const block: EjectaBlock = {
      size,
      scale: [0.7 + random(), 0.55 + random() * 0.6, 0.7 + random()],
      turn: [random() * Math.PI, random() * 0.5],
      // Its middle lies a good third of its size over the ground, so most of it sticks out.
      position: [x, craterTerrain.height(x, z) + size * 0.35, z],
    }
    if (i !== omitted) {
      blocks.push(block)
    }
  }
  return blocks
}

/** the angular blocks of ejecta strewn all over the crater, which nothing moves */
export const ejectaBlocks: ReadonlyArray<EjectaBlock> = scatter()
