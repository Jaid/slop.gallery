import CarvedMesh from '../lib/CarvedMesh.ts'
import Armillary from './Armillary.ts'
import Cobras from './Cobras.ts'
import Limbs from './Limbs.ts'
import Obelisks from './Obelisks.ts'
import Scarab from './Scarab.ts'
import Sun from './Sun.ts'
import Temple from './Temple.ts'
import WingCases from './WingCases.ts'
import Wings from './Wings.ts'

/** A scarab on the roof of a temple gate, who lifts the sun into its last hour of the night. */
export default class extends CarvedMesh {
  readonly armillary = new Armillary(this)
  readonly scarab = this.getScarab()

  override apply() {
    const limbs = new Limbs(this)
    const wings = new Wings(this)
    this.getTemple().apply()
    this.getObelisks().apply()
    this.getCobras().apply()
    this.scarab.apply()
    this.getWingCases().apply()
    limbs.apply()
    wings.apply()
    this.armillary.apply()
    this.getSun().apply()
  }

  protected getCobras() {
    return new Cobras(this)
  }

  protected getObelisks() {
    return new Obelisks(this)
  }

  protected getScarab() {
    return new Scarab(this)
  }

  protected getSun() {
    return new Sun(this)
  }

  protected getTemple() {
    return new Temple(this)
  }

  protected getWingCases() {
    return new WingCases(this)
  }
}
