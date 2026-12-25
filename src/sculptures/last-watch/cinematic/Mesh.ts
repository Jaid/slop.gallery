import SimpleMesh from '../Mesh.ts'

/** the same kraken and lighthouse, carved four times as finely in either direction */
export default class extends SimpleMesh {
  override getDetail() {
    return 4
  }
}
