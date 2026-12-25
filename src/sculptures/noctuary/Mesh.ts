import CarvedMesh from '../lib/CarvedMesh.ts'
import Breast from './Breast.ts'
import Dial from './Dial.ts'
import Grip from './Grip.ts'
import Mantle from './Mantle.ts'
import Mask from './Mask.ts'

/** an owl with a face on either side of its head, perched on a dial without hands */
export default class extends CarvedMesh {
  override apply() {
    const breast = new Breast(this)
    const dial = new Dial(this)
    const grip = new Grip(this)
    const mantle = new Mantle(this)
    const mask = new Mask(this)
    dial.apply()
    grip.apply()
    breast.apply()
    mantle.apply()
    mask.apply()
  }
}
