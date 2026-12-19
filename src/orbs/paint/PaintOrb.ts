import {impastoPaints} from '#src/lib/materials/impastoPaints.ts'

import PromptOrb from '../base/PromptOrb.ts'
import RosetteOrbContents from './RosetteOrbContents.ts'

/** A double rosette of curled palette-knife strokes, slowly turning in clear glass. It has a work painted anew as an artistic painting of its own subject, and unseen brushes paint a flourish of oil strokes into the air around the portal as the result flips out. */
export default class PaintOrb extends PromptOrb {
  override readonly canvasMaterial = 'rag'
  readonly color = impastoPaints.cobaltTeal
  readonly contents = new RosetteOrbContents
  override readonly effect = 'strokes'
  readonly frame = ['brushes'] as const
  readonly id = 'paint'
  readonly mood = 'paint'
  readonly title = 'Paint Orb'
}
