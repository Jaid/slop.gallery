import SimpleMesh from '../Mesh.ts'
import Kraken from './Kraken.ts'
import Lantern from './Lantern.ts'

/** the same kraken and lighthouse, carved four times as finely in either direction, with scars and warts on the one and ornaments on the other */
export default class extends SimpleMesh {
  override getDetail() {
    return 4
  }

  protected override getKraken() {
    return new Kraken(this)
  }

  protected override getLantern() {
    return new Lantern(this)
  }
}
