import type {Finish} from '../feather.ts'

import Plumage from '../Plumage.ts'
import comb from './barbs.ts'
import {crumpleSheet} from './crumple.ts'

/** The same plumage, in which the barbs appear along with the life. */
export default class extends Plumage {
  protected override readonly press = crumpleSheet

  protected override finish(isSimple: boolean, seed: number, length: number, breadth: number, life: number): Finish {
    return isSimple ? {} : comb(seed, length, breadth, life, {
      across: 1,
      along: life < 0.2 ? 1 : 1.5,
    })
  }
}
