import Branch from 'branch-component'

import PortalVisuals from '#src/lib/gallery/fusion/PortalVisuals.ts'

import Preparation from './base/Preparation.ts'
import {WorkParts} from './lib/WorkParts.tsx'

/**
 * What every fusion shows, whatever went into it: its portal, the visuals of which the next portal to open takes over, so it builds nothing of them, and a second set of them it keeps, so their pipelines stay compiled once that portal closed and freed its own, and the work its result flips out as.
 * Prepared again, it only makes visuals for the next portal, and none while some still wait for it.
 * The frame the result wears, the canvas material it is on and the effects bursting out with it depend on what went in; an orb’s are what `OrbPreparation` prepares.
 */
export default class FusionPreparation extends Preparation {
  /** the visuals it keeps, which no portal takes, unless an earlier preparation keeps some */
  readonly keeper?: PortalVisuals
  /** the visuals the next portal takes over, unless some still waited for it */
  readonly spare?: PortalVisuals

  constructor(key: string, id: string, again = false) {
    super(key, id, again)
    if (!again) {
      this.keeper = new PortalVisuals
    }
    if (!PortalVisuals.hasSpare()) {
      this.spare = PortalVisuals.prepare()
    }
    this.keepSpare(() => PortalVisuals.hasSpare())
  }

  protected override get objects() {
    return [this.keeper, this.spare].filter(visuals => visuals !== undefined).map(visuals => visuals.root)
  }

  render() {
    return <Branch not={this.again} then={WorkParts} />
  }
}
