import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import PartyEffect from '../base/PartyEffect.ts'
import playCarillon from './playCarillon.ts'
import RingingBells from './RingingBells.ts'
import {bellExtent, bells, carillonDone} from './score.ts'

/** A choir of ribbon-tied bells fans out and plays a carol, each strike picked out in a crystal of light. */
export default class CarillonEffect extends PartyEffect {
  readonly duration = carillonDone
  readonly id = 'carillon'
  readonly title = 'Christmas carillon'

  createSprites() {
    return new RingingBells(bells)
  }

  extent(floor: number, since = 0) {
    return bells.flatMap(bell => bellExtent(bell, floor, since))
  }

  sound(audio: AudioOutput, site: PartySite) {
    playCarillon(audio, site, bells)
  }
}
