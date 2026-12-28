import PaperWing from '../PaperWing.ts'
import {crumplePart, crumpleSheet} from './crumple.ts'

/** the same wing out of a sheet that shows how often it was folded */
export default class extends PaperWing {
  protected override readonly press = crumpleSheet

  protected override arm() {
    super.arm()
    crumplePart(this.mesh.carving.parts.at(-1)!)
  }
}
