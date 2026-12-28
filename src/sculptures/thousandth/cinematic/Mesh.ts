import Mesh from '../Mesh.ts'
import Bed from './Bed.ts'
import Crane from './Crane.ts'
import Gown from './Gown.ts'
import Hands from './Hands.ts'
import Head from './Head.ts'
import Legs from './Legs.ts'
import PaperWing from './PaperWing.ts'
import Plumage from './Plumage.ts'
import Rug from './Rug.ts'
import Sheet from './Sheet.ts'
import Wing from './Wing.ts'

/** the same work carved six times as finely in either direction, with barbs in the feathers, down on the neck, strands in the hair and in the rug, nails and a stitched hem */
export default class extends Mesh {
  protected override getBed() {
    return new Bed(this)
  }

  protected override getCrane() {
    return new Crane(this)
  }

  override getDetail() {
    return 6
  }

  protected override getGown() {
    return new Gown(this)
  }

  protected override getHands() {
    return new Hands(this)
  }

  protected override getHead() {
    return new Head(this)
  }

  protected override getLegs() {
    return new Legs(this)
  }

  protected override getPaperWing() {
    return new PaperWing(this)
  }

  protected override getPlumage() {
    return new Plumage(this)
  }

  protected override getRug() {
    return new Rug(this)
  }

  protected override getSheet() {
    return new Sheet(this)
  }

  protected override getWing() {
    return new Wing(this)
  }
}
