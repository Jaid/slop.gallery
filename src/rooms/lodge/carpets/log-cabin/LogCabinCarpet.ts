import LodgeCarpet from '../base/LodgeCarpet.ts'
import layLogs from './blocks.ts'
import QuiltGeometry from './QuiltGeometry.ts'
import QuiltMaterial from './QuiltMaterial.ts'

/** A quilt of blanket wool in the log cabin pattern, built like the room round it: padded strips for the logs, dark seams for the chinking and a hearth in the middle of every block. */
export default class LogCabinCarpet extends LodgeCarpet {
  override readonly title = 'Log cabin quilt'

  override createGeometry() {
    return new QuiltGeometry(layLogs())
  }

  override createMaterial() {
    return new QuiltMaterial
  }
}
