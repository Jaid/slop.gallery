import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type OrbGlassMaterial from '#src/orbs/base/OrbGlassMaterial.ts'
import type {Orb} from '#src/orbs/index.ts'
import type {PartyEffect, PartyEffectId} from '#src/party_effects/index.ts'
import type EffectSprites from '#src/party_effects/lib/EffectSprites.ts'

import Branch from 'branch-component'

import readCanvasMaterialParameters from '#src/canvas_materials/lib/canvasMaterialParameters.ts'
import {portraitFrame} from '#src/frames/index.ts'
import PortalVisuals from '#src/lib/gallery/fusion/PortalVisuals.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import {orbBall, orbRadius} from '#src/orbs/index.ts'
import {partyEffects} from '#src/party_effects/index.ts'

import Preparation from './base/Preparation.ts'
import {CanvasParts, FrameParts, WorkParts} from './lib/WorkParts.tsx'

/** the glass of one kind of orb as a preparation draws it: one it keeps and one the next ball of the kind takes over */
type Glass = {
  keeper: OrbGlassMaterial
  orb: Orb
  spare: OrbGlassMaterial
}

/** Glass of the orb for a preparation to draw, a spare among it. */
const glassOf = (orb: Orb): Glass => ({
  orb,
  keeper: orb.createMaterial({radius: orbRadius}),
  spare: orb.prepareGlass({radius: orbRadius}),
})

/**
 * Everything an orb brings to the world in the game of this page, ahead of its fusion: the glass of its ball and of the orb it leaves of itself, the portal of its fusion, which shows its contents in its disc, the party effect it lets burst out of the portal, the frame its result wears with what every work shows besides and the canvas material the result is on.
 * Of the glass, the portal’s visuals and the effect’s sprites, which build their node graphs anew for every material, it makes a spare each, which the next ball of the kind, the next portal showing its contents and the next show of the effect take over with their node graphs built, and a second one it keeps, so their pipelines stay compiled once those are gone.
 * The orb’s mood needs nothing in the world: the render pipeline builds every mood’s screen and gradient map in up front, and its lights’ tints are colors. Only a result made without AI has the mood rendered into its image, on a detached renderer of its own (`src/lib/rendering/moodArtwork.ts`), apart from the world’s pipelines.
 */
export default class OrbPreparation extends Preparation {
  /** the canvas material its result is on, the page’s `?new_canvas_material` before the orb’s own */
  readonly canvasMaterial?: CanvasMaterialId
  /** its party effect in the game of this page, with the sprites it keeps and the spare ones for the next show */
  readonly effect?: {
    effect: PartyEffect
    id: PartyEffectId
    keeper: EffectSprites
    spare: EffectSprites
  }
  /** the frame its result wears in the game of this page, unless the room the result arrives in frames it, or the one `?frame` puts on every work */
  readonly frame?: PortraitFrame
  /** the glass of the orb’s ball and of what a success leaves of it */
  readonly glass: ReadonlyArray<Glass>
  readonly orb: Orb
  /** the visuals of the portal that shows its contents in its disc, those it keeps and the spare ones for the next such portal; none for an orb the portal shows nothing of, whose portal is any fusion’s */
  readonly portal?: {
    keeper: PortalVisuals
    spare: PortalVisuals
  }

  constructor(key: string, id: string, orb: Orb) {
    super(key, id)
    this.orb = orb
    const ingredient = orb.ingredient(environmentSeed)
    const contributed = ingredient.contributions
    const frame = contributed.find(contribution => contribution.kind === 'frame')?.frame
    this.frame = frame && portraitFrame(frame)
    this.canvasMaterial = readCanvasMaterialParameters().new_canvas_material ?? contributed.find(contribution => contribution.kind === 'canvasMaterial')?.canvasMaterial
    const effect = contributed.find(contribution => contribution.kind === 'effect')?.effect
    if (effect) {
      this.effect = {
        id: effect,
        effect: partyEffects[effect],
        keeper: partyEffects[effect].createSprites(),
        spare: partyEffects[effect].prepareSprites(),
      }
    }
    this.glass = [orb, ...orb.remains ? [orb.remains] : []].map(glassOf)
    for (const {orb: kind, spare} of this.glass) {
      this.keepSpare(() => kind.isSpareGlass(spare))
    }
    if (ingredient.look) {
      const spare = PortalVisuals.prepare(ingredient.look)
      this.portal = {
        spare,
        keeper: new PortalVisuals(ingredient.look),
      }
      this.keepSpare(() => PortalVisuals.isSpare(spare))
    }
    if (this.effect) {
      const {effect: kind, spare} = this.effect
      this.keepSpare(() => kind.isSpare(spare))
    }
  }

  protected override get objects() {
    const {effect, portal} = this
    return [...portal ? [portal.keeper.root, portal.spare.root] : [], ...effect ? [effect.keeper, effect.spare] : []]
  }

  render() {
    const {canvasMaterial, frame, glass} = this
    return <>
      {glass.flatMap(({keeper, spare}) => [keeper, spare]).map(material => <mesh key={material.id} castShadow dispose={null} geometry={orbBall()} material={material} />)}
      <Branch if={canvasMaterial}><CanvasParts canvasMaterial={canvasMaterial!} /></Branch>
      <Branch if={frame}><FrameParts frame={frame!} /></Branch>
      <WorkParts />
    </>
  }
}
