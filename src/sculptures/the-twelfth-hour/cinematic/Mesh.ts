import Mesh from '../Mesh.ts'
import Cobras from './Cobras.ts'
import Obelisks from './Obelisks.ts'
import Scarab from './Scarab.ts'
import Sun from './Sun.ts'
import Temple from './Temple.ts'
import WingCases from './WingCases.ts'

/** the same work carved eight times as finely in either direction, with reliefs on the temple and ornaments on the beetle */
export default class extends Mesh {
  protected override getCobras() {
    return new Cobras(this)
  }

  override getDetail() {
    return 8
  }

  protected override getObelisks() {
    return new Obelisks(this)
  }

  protected override getScarab() {
    return new Scarab(this)
  }

  protected override getSun() {
    return new Sun(this)
  }

  protected override getTemple() {
    return new Temple(this)
  }

  protected override getWingCases() {
    return new WingCases(this)
  }
}
