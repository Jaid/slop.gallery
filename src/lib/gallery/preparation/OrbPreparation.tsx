import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type OrbContents from '#src/orbs/base/OrbContents.ts'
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
import {prepare} from './index.ts'
import {CanvasParts, FrameParts, WorkParts} from './lib/WorkParts.tsx'

/** the glass of one kind of orb as a preparation draws it: the spare the next ball of the kind takes over, unless one still waited for it */
type Glass = {
  orb: Orb
  spare?: OrbGlassMaterial
}

/** the glass a preparation draws, for balls of every orb */
const glassOptions = {radius: orbRadius}

/** Prepares everything `orb` brings to the world in this page’s game, unless that is on its way or done with a spare of every kind still waiting; see the `load_orb` tool. Holding an orb prepares it too. */
export function prepareOrb(orb: Orb) {
  return prepare(`orb-${orb.id}`, (key, id, again) => new OrbPreparation(key, id, orb, again))
}

/**
 * Everything an orb brings to the world in the game of this page, ahead of its fusion: the glass of its ball and of the orb it leaves of itself, the portal of its fusion, which shows its contents in its disc, the party effect it lets burst out of the portal, the frame its result wears with what every work shows besides and the canvas material the result is on.
 * Of the glass, the portal’s visuals and the effect’s sprites, which build their node graphs anew for every material, it makes a spare each, which the next ball of the kind, the next portal showing its contents and the next show of the effect take over with their node graphs built, unless one still waits for them. It keeps no second one of them, unlike `FusionPreparation`: a game rarely fuses an orb of a kind twice, so their pipelines are freed with the portal, the show or the ball that took them over, and a preparation of the orb after that compiles them anew in the background.
 * Prepared again, once one of those spares was taken over, it only makes spares in place of those taken: the first preparation keeps the frame, the canvas material and the work compiled.
 * The orb’s mood needs nothing in the world: the render pipeline builds every mood’s screen and gradient map in up front, and its lights’ tints are colors. Only a result made without AI has the mood rendered into its image, on a detached renderer of its own (`src/lib/rendering/moodArtwork.ts`), apart from the world’s pipelines.
 */
export default class OrbPreparation extends Preparation {
  /** the canvas material its result is on, the page’s `?new_canvas_material` before the orb’s own */
  readonly canvasMaterial?: CanvasMaterialId
  /** what the portal of its fusion shows in its disc, if anything */
  readonly contents?: OrbContents
  /** its party effect in the game of this page, with the spare sprites for the next show, unless some still waited for it */
  readonly effect?: {
    effect: PartyEffect
    id: PartyEffectId
    spare?: EffectSprites
  }
  /** the frame its result wears in the game of this page, unless the room the result arrives in frames it, or the one `?frame` puts on every work */
  readonly frame?: PortraitFrame
  /** the glass of the orb’s ball and of what a success leaves of it */
  readonly glass: ReadonlyArray<Glass>
  readonly orb: Orb
  /** the visuals for the next portal that shows its contents in its disc, unless some still waited for it; none for an orb the portal shows nothing of, whose portal is any fusion’s */
  readonly portal?: PortalVisuals

  constructor(key: string, id: string, orb: Orb, again = false) {
    super(key, id, again)
    this.orb = orb
    const ingredient = orb.ingredient(environmentSeed)
    const contributed = ingredient.contributions
    const frame = contributed.find(contribution => contribution.kind === 'frame')?.frame
    this.frame = frame && portraitFrame(frame)
    this.canvasMaterial = readCanvasMaterialParameters().new_canvas_material ?? contributed.find(contribution => contribution.kind === 'canvasMaterial')?.canvasMaterial
    this.glass = [orb, ...orb.remains ? [orb.remains] : []].map(kind => ({
      orb: kind,
      spare: this.spare(() => kind.hasSpareGlass(glassOptions), () => kind.prepareGlass(glassOptions)),
    }))
    const contents = ingredient.look
    if (contents) {
      this.contents = contents
      this.portal = this.spare(() => PortalVisuals.hasSpare(contents), () => PortalVisuals.prepare(contents))
    }
    const effect = contributed.find(contribution => contribution.kind === 'effect')?.effect
    if (effect) {
      const kind = partyEffects[effect]
      this.effect = {
        id: effect,
        effect: kind,
        spare: this.spare(() => kind.hasSpare(), () => kind.prepareSprites()),
      }
    }
  }

  protected override get objects() {
    return [this.portal?.root, this.effect?.spare].filter(object => object !== undefined)
  }

  render() {
    const {again, canvasMaterial, frame, glass} = this
    return <>
      {glass.map(({spare}) => spare).filter(material => material !== undefined).map(material => <mesh key={material.id} castShadow dispose={null} geometry={orbBall()} material={material} />)}
      <Branch not={again}>
        <Branch if={canvasMaterial}><CanvasParts canvasMaterial={canvasMaterial!} /></Branch>
        <Branch if={frame}><FrameParts frame={frame!} /></Branch>
        <WorkParts />
      </Branch>
    </>
  }

  /** A spare of a kind, made by `make`, unless one still waits for its user, as `waiting` tells, which it watches from now on. */
  private spare<Part>(waiting: () => boolean, make: () => Part) {
    const spare = waiting() ? undefined : make()
    this.keepSpare(waiting)
    return spare
  }
}
