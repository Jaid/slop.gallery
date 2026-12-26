import Mesh from '../Mesh.ts'
import Bust from './Bust.ts'
import Garden from './Garden.ts'
import Tresses from './Tresses.ts'
import Winter from './Winter.ts'

/** the same herm, carved eight times as finely in either direction, with a meander around the plinth, veins in the leaves and strands in the hair */
export default class extends Mesh {
  protected override getBust() {
    return new Bust(this)
  }

  override getDetail() {
    return 8
  }

  protected override getGarden() {
    return new Garden(this)
  }

  protected override getTresses() {
    return new Tresses(this)
  }

  protected override getWinter() {
    return new Winter(this)
  }
}
