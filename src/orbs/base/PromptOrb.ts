import type {ImageMapKind} from '#src/canvas_materials/lib/imageMaps.ts'
import type {ItemIngredient} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import type {MoodId} from '#src/moods/index.ts'

import {transparentOrb} from '../transparent/TransparentOrb.ts'
import Orb from './Orb.ts'

/**
 * An orb filled with a scene of its own, which contributes a prompt and its frame, if it has one, to the fusion of a portrait it is thrown into, while its contents fill the fusion’s portal in turn with the portrait’s image. A success empties it of its scene, and its clear glass flips back out of the portal as a Transparent Orb.
 * Its prompt is the Slop Gallery service’s: the orb names the service’s recipe of its id, whose words the service rolls in the seed of the world the fusion happens in (see the service’s `src/recipes`).
 */
export default abstract class PromptOrb extends Orb {
  /** the orb’s glow, which tints the portal of the fusion */
  abstract readonly color: number
  /** the map the service draws of the picture the orb’s recipe paints, which the canvas material it contributes reads, like the Christmas Orb’s light map, and which the recipe asks the picture to make room for; none by default */
  readonly map?: ImageMapKind
  abstract override readonly mood: MoodId
  /** the clear glass the orb leaves once a success emptied it */
  override readonly remains = transparentOrb

  /** The orb contributes its prompt by the service’s recipe of its id, with the map it asks for, its frame and its effect, if it has them, and shows in the portal by its glow and its contents; its mood stands in for its prompt in a result made without AI. */
  override ingredient(seed: number): ItemIngredient {
    const orb = super.ingredient(seed)
    return {
      ...orb,
      contributions: [
        {
          kind: 'prompt',
          recipe: this.id,
          ...this.map ? {map: this.map} : {},
        },
        ...orb.contributions,
      ],
      glow: this.color,
      look: this.contents,
      mood: this.mood,
    }
  }
}
