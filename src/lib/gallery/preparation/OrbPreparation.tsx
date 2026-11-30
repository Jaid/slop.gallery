import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type OrbGlassMaterial from '#src/orbs/base/OrbGlassMaterial.ts'
import type {Orb} from '#src/orbs/index.ts'
import type {PartyEffect, PartyEffectId} from '#src/party_effects/index.ts'
import type EffectSprites from '#src/party_effects/lib/EffectSprites.ts'

import Branch from 'branch-component'

import DynamicImageMaterial from '#component/DynamicImageMaterial'
import readCanvasMaterialParameters from '#src/canvas_materials/lib/canvasMaterialParameters.ts'
import {portraitFrame} from '#src/frames/index.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import {orbGeometry, orbRadius} from '#src/orbs/index.ts'
import {partyEffects} from '#src/party_effects/index.ts'

import Preparation from './base/Preparation.ts'
import {FrameParts, preparedImage, preparedWork, WorkParts} from './lib/WorkParts.tsx'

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
 * Everything an orb brings to the world in the game of this page, ahead of its fusion: the glass of its ball and of the orb it leaves of itself, the party effect it lets burst out of the portal, the frame its result wears with what every work shows besides, the canvas material the result is on and the photograph the portal shows of it, decoded.
 * Of the glass and the effect’s sprites, which build their node graphs anew for every material, it makes a spare each, which the next ball of the kind and the next show of the effect take over with their node graphs built, and a second one it keeps, so their pipelines stay compiled once those are gone.
 * The orb’s mood needs nothing: the render pipeline builds every mood’s screen and gradient map in up front, and its lights’ tints are colors.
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
  /** the URL of the photograph the portal shows of it, if it has one */
  readonly photo?: string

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
    this.photo = ingredient.look
    this.glass = [orb, ...orb.remains ? [orb.remains] : []].map(glassOf)
    for (const {orb: kind, spare} of this.glass) {
      this.keepSpare(() => kind.isSpareGlass(spare))
    }
    if (this.effect) {
      const {effect: kind, spare} = this.effect
      this.keepSpare(() => kind.isSpare(spare))
    }
  }

  protected override get objects() {
    return this.effect ? [this.effect.keeper, this.effect.spare] : []
  }

  render() {
    const {canvasMaterial, frame, glass, photo} = this
    const {width, height} = preparedWork
    return <>
      {glass.flatMap(({keeper, spare}) => [keeper, spare]).map(material => <mesh key={material.id} castShadow material={material}><sphereGeometry args={orbGeometry} /></mesh>)}
      <Branch if={canvasMaterial}>
        <mesh castShadow>
          <planeGeometry args={[width, height]} />
          <DynamicImageMaterial canvasMaterial={canvasMaterial} size={preparedWork} source={preparedImage} toneMapped={false} />
        </mesh>
      </Branch>
      {/* Decoded and held in the artworks’ cache for as long as the preparation stays, which the portal finds it in. */}
      <Branch if={photo}>
        <mesh>
          <planeGeometry args={[width, height]} />
          <DynamicImageMaterial size={preparedWork} source={photo} toneMapped={false} />
        </mesh>
      </Branch>
      <Branch if={frame}><FrameParts frame={frame!} /></Branch>
      <WorkParts />
    </>
  }
}
