import PortalVisuals from '#src/lib/gallery/fusion/PortalVisuals.ts'

import Preparation from './base/Preparation.ts'
import {WorkParts} from './lib/WorkParts.tsx'

/**
 * What every fusion shows, whatever went into it: its portal, the visuals of which the next portal to open takes over, so it builds nothing of them, and a second set of them it keeps, so their pipelines stay compiled once that portal closed and freed its own, and the work its result flips out as.
 * The frame the result wears, the canvas material it is on and the effects bursting out with it depend on what went in; an orb’s are what `OrbPreparation` prepares.
 */
export default class FusionPreparation extends Preparation {
  /** the visuals it keeps, which no portal takes */
  readonly keeper = new PortalVisuals
  /** the visuals the next portal takes over */
  readonly spare = PortalVisuals.prepare()

  constructor(key: string, id: string) {
    super(key, id)
    this.keepSpare(() => PortalVisuals.isSpare(this.spare))
  }

  protected override get objects() {
    return [this.keeper.root, this.spare.root]
  }

  render() {
    return <WorkParts />
  }
}
