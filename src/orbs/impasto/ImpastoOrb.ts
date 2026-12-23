import hsl from 'okhsl'

import PromptOrb from '../base/PromptOrb.ts'
import ImpastoOrbContents from './ImpastoOrbContents.ts'

/** A two-layer sculpture of curved, heavy-bodied palette-knife strokes suspended in warm amber linseed oil with trapped air bubbles inside clear glass, slowly turning as one piece. It has a work redone as a bold digital impasto artwork of its own content, and an unseen palette knife slaps thick smears of paint into the air around the portal as the result flips out. */
export default class ImpastoOrb extends PromptOrb {
  override readonly canvasMaterial = 'linseed'
  readonly color = hsl.integer(48, 76, 71)
  readonly contents = new ImpastoOrbContents
  override readonly effect = 'smears'
  readonly frame = ['canvas'] as const
  readonly id = 'impasto'
  readonly mood = 'impasto'
  readonly title = 'Impasto Orb'
}
