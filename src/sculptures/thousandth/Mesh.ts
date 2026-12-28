import CarvedMesh from '../lib/CarvedMesh.ts'
import Bed from './Bed.ts'
import Crane from './Crane.ts'
import Gown from './Gown.ts'
import Hands from './Hands.ts'
import Head from './Head.ts'
import Legs from './Legs.ts'
import PaperWing from './PaperWing.ts'
import Plumage from './Plumage.ts'
import Pose from './Pose.ts'
import Rug from './Rug.ts'
import Senbazuru from './Senbazuru.ts'
import Sheet from './Sheet.ts'
import Slippers from './Slippers.ts'
import Wing from './Wing.ts'

/** The thousandth paper crane, folded out of the sheet of an empty hospital bed. It comes alive on its way up and carries the child away in her sleep. */
export default class extends CarvedMesh {
  readonly crane = this.getCrane()
  readonly pose = new Pose(this.crane)
  readonly sheet = this.getSheet()

  override apply() {
    const senbazuru = new Senbazuru(this)
    const slippers = new Slippers(this)
    this.getBed().apply()
    this.getRug().apply()
    slippers.apply()
    senbazuru.apply()
    this.sheet.apply()
    this.crane.apply()
    this.getGown().apply()
    this.getHead().apply()
    this.getHands().apply()
    this.getLegs().apply()
    this.getWing().apply()
    this.getPaperWing().apply()
    this.getPlumage().apply()
  }

  protected getBed() {
    return new Bed(this)
  }

  protected getCrane() {
    return new Crane(this)
  }

  protected getGown() {
    return new Gown(this)
  }

  protected getHands() {
    return new Hands(this)
  }

  protected getHead() {
    return new Head(this)
  }

  protected getLegs() {
    return new Legs(this)
  }

  protected getPaperWing() {
    return new PaperWing(this)
  }

  protected getPlumage() {
    return new Plumage(this)
  }

  protected getRug() {
    return new Rug(this)
  }

  protected getSheet() {
    return new Sheet(this)
  }

  protected getWing() {
    return new Wing(this)
  }
}
