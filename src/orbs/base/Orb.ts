import type {CanvasMaterialChoice} from '#src/canvas_materials/lib/canvasMaterialChoice.ts'
import type {FrameChoice} from '#src/frames/lib/frameChoice.ts'
import type {IngredientContribution, ItemIngredient} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import type {MoodId} from '#src/moods/index.ts'
import type {PartyEffectChoice, PartyEffectId} from '#src/party_effects/index.ts'
import type OrbContents from './OrbContents.ts'
import type {OrbGlassOptions} from './OrbGlassMaterial.ts'

import {pickCanvasMaterial} from '#src/canvas_materials/lib/canvasMaterialChoice.ts'
import {pickFrame} from '#src/frames/lib/frameChoice.ts'
import Spares from '#src/lib/gallery/preparation/Spares.ts'
import {pickEffect} from '#src/party_effects/lib/effectChoice.ts'

import OrbGlassMaterial from './OrbGlassMaterial.ts'

/**
 * A kind of orb: a glass ball, which is an ingredient of the fusion of a portrait it is thrown into, contributing whatever it contributes instead of a studio photograph of itself, and which a success uses up.
 * Its prop is `prop-orb-<id>`, and it lives in a folder of its own.
 */
export default abstract class Orb {
  /** the canvas material the orb contributes to a fusion, or several, of which every game picks one; without one, the result takes the finish of the first portrait that has one */
  readonly canvasMaterial?: CanvasMaterialChoice
  /** what the orb holds inside its glass: a scene of its own, or nothing but crystal */
  abstract readonly contents: OrbContents
  /** the party effect the orb contributes to the portal of its fusion and lets burst out of the alchemy machine’s cannon, or several, of which every game picks one, if any */
  readonly effect?: PartyEffectChoice
  /** the frame the orb contributes to a fusion, or several, of which every game picks one; without one, the room the result arrives in frames it */
  readonly frame?: FrameChoice
  abstract readonly id: string
  /** the id of the mood that comes over the world while the player holds the orb, if any */
  readonly mood?: MoodId
  /** the orb a success that used this one up leaves of it, which flips out of the portal after the result, if any */
  readonly remains?: Orb
  abstract readonly title: string
  /** glass made ahead for balls of the orb yet to come, see {@link prepareGlass} */
  readonly #spareGlass = new Spares<OrbGlassMaterial>

  get propId() {
    return `prop-orb-${this.id}`
  }

  /** the glass with whatever the orb holds inside, for a ball of the given radius */
  createMaterial(options: OrbGlassOptions) {
    return new OrbGlassMaterial(options, this.contents)
  }

  /** The glass for a new ball of the orb: one {@link prepareGlass} made for a ball of its radius, which a preparation drew, so its node graphs are built for every pass already, or else a new one. */
  glass(options: OrbGlassOptions) {
    return this.#spareGlass.take(spare => spare.radius === options.radius) ?? this.createMaterial(options)
  }

  /** Whether glass {@link prepareGlass} made for a ball of the radius in `options` still waits for its ball. */
  hasSpareGlass({radius}: OrbGlassOptions) {
    return this.#spareGlass.some(spare => spare.radius === radius)
  }

  /** the orb as an ingredient of a fusion in the environment of `seed`: it contributes its frame, its canvas material and its effect, if it has them, and is latched on with a ping of its glass */
  ingredient(seed: number): ItemIngredient {
    const contributions: Array<IngredientContribution> = []
    if (this.frame) {
      contributions.push({
        kind: 'frame',
        frame: pickFrame(seed, this.frame),
      })
    }
    if (this.canvasMaterial) {
      contributions.push({
        kind: 'canvasMaterial',
        canvasMaterial: pickCanvasMaterial(seed, this.canvasMaterial),
      })
    }
    const effect = this.partyEffect(seed)
    if (effect) {
      contributions.push({
        kind: 'effect',
        effect,
      })
    }
    return {
      contributions,
      latch: 'glass',
    }
  }

  /** Whether {@link prepareGlass} made the glass and no ball took it yet. */
  isSpareGlass(glass: OrbGlassMaterial) {
    return this.#spareGlass.has(glass)
  }

  /** The party effect the orb brings in the game of `seed`, if any. */
  partyEffect(seed: number): PartyEffectId | undefined {
    return this.effect && pickEffect(seed, this.effect)
  }

  /** Glass for a ball of the orb yet to come, kept for the next {@link glass} of its radius, which takes it over; drawn ahead by whoever prepares it, it builds nothing as the ball comes. */
  prepareGlass(options: OrbGlassOptions) {
    const glass = this.createMaterial(options)
    this.#spareGlass.put(glass)
    return glass
  }
}
