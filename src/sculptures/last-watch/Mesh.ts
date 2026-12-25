import CarvedMesh from '../lib/CarvedMesh.ts'
import Keeper from './Keeper.ts'
import Kraken from './Kraken.ts'
import Lantern from './Lantern.ts'
import Openings from './Openings.ts'
import Reef from './Reef.ts'
import Tower from './Tower.ts'

/** a kraken climbing a lighthouse, whose keeper holds out a light to it */
export default class extends CarvedMesh {
  readonly kraken = new Kraken(this)

  override apply() {
    const keeper = new Keeper(this)
    const lantern = new Lantern(this)
    const openings = new Openings(this)
    const reef = new Reef(this)
    const tower = new Tower(this)
    tower.apply()
    openings.apply()
    lantern.apply()
    keeper.apply()
    this.kraken.apply()
    reef.apply()
  }
}
