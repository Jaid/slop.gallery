import type {PartyEffect} from '#src/party_effects/index.ts'

import Preparation from './base/Preparation.ts'

/** The next standalone show and the next portal showing the effect take their sprites from the same pool. */
export default class PartyEffectPreparation extends Preparation {
  constructor(key: string, id: string, effect: PartyEffect, again: boolean) {
    super(key, id, again)
    this.drawSpare(taken => effect.prepareSprites(taken), () => effect.hasSpare())
  }

  render() {
    return null
  }
}
