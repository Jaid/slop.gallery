import {Matrix4} from 'three/webgpu'

import CarvedGeometry from '../lib/CarvedGeometry.ts'
import Carving from '../lib/Carving.ts'
import {v} from '../lib/sections.ts'
import {bee} from './bee.ts'
import {hand} from './hand.ts'
import {lotus} from './lotus.ts'
import {pool} from './pool.ts'

/** A hand rising from a pool with a lotus between its fingers and a bee on its back. */
export default class FirstLightGeometry extends CarvedGeometry {
  constructor(cinematic = false) {
    const stone = new Carving
    // Each subdivision quadruples the hand’s triangles, which a single one keeps within the realtime budget.
    hand(stone, cinematic ? 3 : 1)
    lotus(stone)
    pool(stone)
    bee(stone)
    const placement = new Matrix4
    placement.makeRotationY(-0.21).scale(v(0.974, 0.974, 0.974)).setPosition(0.054, 0, 0)
    super(stone, placement)
  }
}
