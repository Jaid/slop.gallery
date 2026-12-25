import {Matrix4} from 'three/webgpu'

import CarvedMesh from '../lib/CarvedMesh.ts'
import {v} from '../lib/sections.ts'
import Bee from './Bee.ts'
import Hand from './Hand.ts'
import Lotus from './Lotus.ts'
import Pool from './Pool.ts'

/** a hand rising from a pool with a lotus between its fingers and a bee on its back */
export default class extends CarvedMesh {
  override apply() {
    const bee = new Bee(this)
    const hand = new Hand(this)
    const lotus = new Lotus(this)
    const pool = new Pool(this)
    hand.apply()
    lotus.apply()
    pool.apply()
    bee.apply()
  }

  override getPlacement() {
    const placement = new Matrix4
    return placement.makeRotationY(-0.21).scale(v(0.974, 0.974, 0.974)).setPosition(0.039, 0, 0)
  }
}
