import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type OrbContents from '#src/orbs/base/OrbContents.ts'
import type {Orb} from '#src/orbs/index.ts'
import type {PartyEffectId} from '#src/party_effects/index.ts'

import {Mesh} from 'three/webgpu'

import readCanvasMaterialParameters from '#src/canvas_materials/lib/canvasMaterialParameters.ts'
import {portraitFrame} from '#src/frames/index.ts'
import PortalVisuals from '#src/lib/gallery/fusion/PortalVisuals.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import {orbBall, orbRadius} from '#src/orbs/index.ts'
import {partyEffects} from '#src/party_effects/index.ts'

import Preparation from './base/Preparation.ts'
import {prepare} from './index.ts'
import {CanvasParts, FrameParts, WorkParts} from './lib/WorkParts.tsx'

/** the glass a preparation draws, for balls of every orb */
const glassOptions = {radius: orbRadius}
/** A temporary mesh, not a React child: when a ball takes the glass it must leave the preparation at once, even mid-warmup. */
const glass = (orb: Orb, taken: () => void) => {
  const mesh = new Mesh(orbBall(), orb.prepareGlass(glassOptions, taken))
  mesh.castShadow = true
  return mesh
}

/** Pickup and WebMCP prepare the same fusion. Only the tool needs glass for a ball yet to arrive: a held ball already has its own. */
export function prepareOrb(orb: Orb, source: 'load' | 'pickup' = 'load') {
  const needsBall = source === 'load' && !orb.hasSpareGlass(glassOptions)
  return prepare(`orb-${orb.id}`, (key, id, again) => new OrbPreparation(key, id, orb, again, needsBall), needsBall)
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
  /** its party effect in the game of this page */
  readonly effect?: PartyEffectId
  /** the frame its result wears in the game of this page, unless the room the result arrives in frames it, or the one `?frame` puts on every work */
  readonly frame?: PortraitFrame

  constructor(key: string, id: string, orb: Orb, again: boolean, needsBall: boolean) {
    super(key, id, again)
    const ingredient = orb.ingredient(environmentSeed)
    const contributed = ingredient.contributions
    const frame = contributed.find(contribution => contribution.kind === 'frame')?.frame
    this.frame = frame && portraitFrame(frame)
    this.canvasMaterial = readCanvasMaterialParameters().new_canvas_material ?? contributed.find(contribution => contribution.kind === 'canvasMaterial')?.canvasMaterial
    const contents = ingredient.look
    if (contents) {
      this.contents = contents
      this.drawSpare(taken => PortalVisuals.prepare(contents, taken).root, () => PortalVisuals.hasSpare(contents))
    }
    this.effect = contributed.find(contribution => contribution.kind === 'effect')?.effect
    if (this.effect) {
      const kind = partyEffects[this.effect]
      this.drawSpare(taken => kind.prepareSprites(taken), () => kind.hasSpare())
    }
    if (needsBall) {
      // Only another load_orb should replace this glass, not a pickup of the very ball that took it.
      this.drawSpare(taken => glass(orb, taken))
    }
    const {remains} = orb
    if (remains) {
      this.drawSpare(taken => glass(remains, taken), () => remains.hasSpareGlass(glassOptions))
    }
  }

  render() {
    if (this.again) {
      return null
    }
    return <>
      {this.frame && <FrameParts frame={this.frame} />}
      <WorkParts />
      {this.canvasMaterial && <CanvasParts canvasMaterial={this.canvasMaterial} />}
    </>
  }
}
