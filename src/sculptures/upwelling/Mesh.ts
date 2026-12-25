import CarvedMesh from '../lib/CarvedMesh.ts'
import Calf from './Calf.ts'
import Harpoon from './Harpoon.ts'
import Mother from './Mother.ts'
import Sea from './Sea.ts'

/** a humpback whale rising with her newborn on one flipper */
export default class extends CarvedMesh {
  readonly mother = new Mother(this)

  override apply() {
    const calf = new Calf(this)
    const harpoon = new Harpoon(this)
    const sea = this.getSea()
    this.mother.apply()
    harpoon.apply()
    calf.apply()
    sea.apply()
  }

  getSea() {
    return new Sea(this)
  }
}
