import SimpleMesh from '../Mesh.ts'
import Sea from './Sea.ts'

/** the same whales and waves, carved six times as finely in either direction */
export default class extends SimpleMesh {
  override getDetail() {
    return 6
  }

  override getSea() {
    return new Sea(this)
  }
}
