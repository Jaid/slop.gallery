import type {ItemIngredient} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import type {MoodId} from '#src/moods/index.ts'

import {transparentOrb} from '../transparent/TransparentOrb.ts'
import Orb from './Orb.ts'

/** An orb filled with a scene of its own, which contributes its prompt as an instruction and its frame, if it has one, to the fusion of a portrait it is thrown into, while the fusion’s portal shows its photograph, which lies in the orb’s folder. A success empties it of its scene, and its clear glass flips back out of the portal as a Transparent Orb. */
export default abstract class PromptOrb extends Orb {
  /** the orb’s glow, which tints the portal of the fusion */
  abstract readonly color: number
  abstract override readonly mood: MoodId
  /** the URL of an image of it, which the portal of its fusion shows; made in advance, as its glass takes seconds to compile for the studio a thrown prop is photographed in */
  abstract readonly photo: string
  /** the clear glass the orb leaves once a success emptied it */
  override readonly remains = transparentOrb

  /** The orb contributes its prompt as an instruction, its frame and its effect, if it has them, and shows in the portal by its glow and its photograph; its mood stands in for its prompt in a result made without AI. */
  override ingredient(seed: number): ItemIngredient {
    const orb = super.ingredient(seed)
    return {
      ...orb,
      contributions: [
        {
          kind: 'instruction',
          instruction: this.prompt(seed),
        },
        ...orb.contributions,
      ],
      glow: this.color,
      look: this.photo,
      mood: this.mood,
    }
  }

  /** the orb’s whole instruction to the image model in the environment of `seed`, sent verbatim along with the image */
  abstract prompt(seed: number): string
}
