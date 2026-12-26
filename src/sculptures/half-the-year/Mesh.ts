import CarvedMesh from '../lib/CarvedMesh.ts'
import Bust from './Bust.ts'
import Garden from './Garden.ts'
import Spring from './Spring.ts'
import Teeth from './Teeth.ts'
import Thorns from './Thorns.ts'
import Tresses from './Tresses.ts'
import Winter from './Winter.ts'

/** A double herm of Persephone. The two faces share a skull, a parting and a crown. */
export default class extends CarvedMesh {
  override apply() {
    const spring = new Spring(this)
    const teeth = new Teeth(this)
    const thorns = new Thorns(this)
    spring.apply()
    this.getWinter().apply()
    teeth.apply()
    this.getBust().apply()
    this.getTresses().apply()
    thorns.apply()
    this.getGarden().apply()
  }

  protected getBust() {
    return new Bust(this)
  }

  protected getGarden() {
    return new Garden(this)
  }

  protected getTresses() {
    return new Tresses(this)
  }

  protected getWinter() {
    return new Winter(this)
  }
}
