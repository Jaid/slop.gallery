import type {ItemIngredient, SeparatePasses} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import type {MoodId} from '#src/moods/index.ts'

import {transparentOrb} from '../transparent/TransparentOrb.ts'
import Orb from './Orb.ts'

/** An orb filled with a scene of its own, which contributes its prompt as an instruction and its frame, if it has one, to the fusion of a portrait it is thrown into, while its contents fill the fusion’s portal in turn with the portrait’s image. A success empties it of its scene, and its clear glass flips back out of the portal as a Transparent Orb. */
export default abstract class PromptOrb extends Orb {
  /** the orb’s glow, which tints the portal of the fusion */
  abstract readonly color: number
  abstract override readonly mood: MoodId
  /** the clear glass the orb leaves once a success emptied it */
  override readonly remains = transparentOrb
  /** the map its prompt asks the image model to draw along with the picture, which the canvas material it contributes reads, like the Christmas Orb’s light map, and how to ask for the picture alone, for a service that draws one image at a time and the map of the finished picture after it; none by default */
  readonly separate?: SeparatePasses

  /** The orb contributes its prompt as an instruction, with the map it asks for, its frame and its effect, if it has them, and shows in the portal by its glow and its contents; its mood stands in for its prompt in a result made without AI. */
  override ingredient(seed: number): ItemIngredient {
    const orb = super.ingredient(seed)
    return {
      ...orb,
      contributions: [
        {
          kind: 'instruction',
          instruction: this.prompt(seed),
          ...this.separate ? {separate: this.separate} : {},
        },
        ...orb.contributions,
      ],
      glow: this.color,
      look: this.contents,
      mood: this.mood,
    }
  }

  /** the orb’s whole instruction to the image model in the environment of `seed`, sent verbatim along with the image */
  abstract prompt(seed: number): string
}
