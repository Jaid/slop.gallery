import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {PortraitFrameId} from '#src/frames/index.ts'
import type {FrameSize} from '#src/lib/gallery/preparation/frameGeometry.ts'
import type {Prepared} from '#src/lib/gallery/preparation/index.ts'
import type {MoodId} from '#src/moods/index.ts'
import type {PartyEffectId} from '#src/party_effects/index.ts'

import {canvasMaterialIds, isCanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import {frameIdOf, portraitFrame} from '#src/frames/index.ts'
import {frameIds} from '#src/frames/lib/frameParameter.ts'
import FusionSound from '#src/lib/audio/FusionSound.ts'
import SoundEngine from '#src/lib/audio/SoundEngine.ts'
import CanvasMaterialPreparation from '#src/lib/gallery/preparation/CanvasMaterialPreparation.tsx'
import {prepareFrameGeometry} from '#src/lib/gallery/preparation/frameGeometry.ts'
import FramePreparation from '#src/lib/gallery/preparation/FramePreparation.tsx'
import FusionPreparation from '#src/lib/gallery/preparation/FusionPreparation.tsx'
import {prepare} from '#src/lib/gallery/preparation/index.ts'
import PartyEffectPreparation from '#src/lib/gallery/preparation/PartyEffectPreparation.ts'
import PlacementPreparation from '#src/lib/gallery/preparation/PlacementPreparation.tsx'
import {useGallery} from '#src/lib/gallery/store.ts'
import {partyEffects} from '#src/party_effects/index.ts'

/** how asking for a preparation went, which loads on after the answer */
export type PreparationLoad = {
  /** whether it is done already */
  done: boolean
  /** its id; `get_loading_items` lists `preparation:<id>` until it is done */
  preparation: string
  /** whether this call queued it, rather than finding one of the same still of use from an earlier call */
  queued: boolean
}
/** what to prepare, for the tools preparing one thing of a kind */
export type LoadInput = {
  /** its id, like the orb `frost`, the frame `marly` or the canvas material `linen` */
  id: string
}
export type FrameLoadInput = LoadInput & (FrameSize | {
  height?: never
  width?: never
})
export type CanvasMaterialLoad = PreparationLoad & {
  canvasMaterial: CanvasMaterialId
}
export type FrameLoad = PreparationLoad & {
  /** the frame it prepares, which `?frame` puts in the place of every other */
  frame: PortraitFrameId
  geometry?: FrameSize
}
export type PartyEffectLoad = PreparationLoad & {
  effect: PartyEffectId
}
export type OrbLoad = PreparationLoad & {
  /** the canvas material its result is on, if any */
  canvasMaterial?: CanvasMaterialId
  /** whether the portal of its fusion shows its contents in its disc, which it prepares that portal for */
  contents: boolean
  /** the party effect it lets burst out of the portal in this page’s game, if any */
  effect?: PartyEffectId
  /** the frame its result wears in this page’s game, unless the room it arrives in frames it */
  frame?: PortraitFrameId
  geometry?: FrameSize
  /** the mood it casts while held, if any, which needs nothing prepared */
  mood?: MoodId
  orb: string
  /** the kind of orb a success leaves of it, if any, whose glass it prepares too */
  remains?: string
}

const answer = ({preparation, queued}: Prepared): PreparationLoad => ({
  preparation: preparation.id,
  queued,
  done: preparation.done,
})

/** Prepares what every fusion shows, its portal and the work its result flips out as; see the `load_fusion` tool. */
export function loadFusion(): PreparationLoad {
  if (useGallery.getState().sound) {
    FusionSound.prepare(SoundEngine.prepareContext())
  }
  return answer(prepare('fusion', (key, id, again) => new FusionPreparation(key, id, again)))
}

/** Prepares the preview and starts the wireframe worker without picking up a work. */
export function loadPlacement(): PreparationLoad {
  return answer(prepare('placement', (key, id) => new PlacementPreparation(key, id)))
}

/** Prepares the frame `id` ahead of the first work wearing it, or the one `?frame` puts on every work; see the `load_frame` tool. */
export function loadFrame(input: FrameLoadInput): FrameLoad {
  const {id} = input
  if (!frameIds.includes(id as PortraitFrameId)) {
    throw new Error(`There is no frame “${id}”. Frames: ${frameIds.join(', ')}.`)
  }
  const frame = portraitFrame(id as PortraitFrameId)
  const worn = frameIdOf(frame)
  return {
    ...answer(prepare(`frame-${worn}`, (key, preparation) => new FramePreparation(key, preparation, frame))),
    frame: worn,
    ...input.width === undefined ? {} : {geometry: prepareFrameGeometry(frame, input)},
  }
}

/** Prepares the canvas material `id` ahead of the first work on it; see the `load_canvas_material` tool. */
export function loadCanvasMaterial({id: canvasMaterial}: LoadInput): CanvasMaterialLoad {
  if (!isCanvasMaterialId(canvasMaterial)) {
    throw new Error(`There is no canvas material “${canvasMaterial}”. Canvas materials: ${canvasMaterialIds.join(', ')}.`)
  }
  return {
    ...answer(prepare(`canvas-material-${canvasMaterial}`, (key, id) => new CanvasMaterialPreparation(key, id, canvasMaterial))),
    canvasMaterial,
  }
}

/** Prepares a burst without starting a party or sounding it. */
export function loadPartyEffect({id}: LoadInput): PartyEffectLoad {
  if (!Object.hasOwn(partyEffects, id)) {
    throw new Error(`There is no party effect “${id}”. Party effects: ${Object.keys(partyEffects).join(', ')}.`)
  }
  const effect = id as PartyEffectId
  prepareBurst(effect)
  return {
    ...answer(prepare(`party-effect-${effect}`, (key, preparation, again) => new PartyEffectPreparation(key, preparation, partyEffects[effect], again))),
    effect,
  }
}

/** Prepares everything the orb of the kind `id` brings to the world in this page’s game, including the glass of a ball yet to arrive, which a pickup skips; see the `load_orb` tool. */
export async function loadOrb(input: FrameLoadInput): Promise<OrbLoad> {
  const {id} = input
  const [{orbs}, {prepareOrb}] = await Promise.all([import('#src/orbs/index.ts'), import('#src/lib/gallery/preparation/OrbPreparation.tsx')])
  const orb = orbs.find(candidate => candidate.id === id)
  if (!orb) {
    throw new Error(`There is no orb “${id}”. Orbs: ${orbs.map(candidate => candidate.id).join(', ')}.`)
  }
  const prepared = prepareOrb(orb)
  const {canvasMaterial, contents, effect, frame} = prepared.preparation
  if (effect) {
    prepareBurst(effect)
  }
  return {
    ...answer(prepared),
    orb: orb.id,
    ...frame ? {frame: frameIdOf(frame)} : {},
    ...frame && input.width !== undefined ? {geometry: prepareFrameGeometry(frame, input)} : {},
    ...canvasMaterial ? {canvasMaterial} : {},
    ...effect ? {effect} : {},
    contents: contents !== undefined,
    ...orb.remains ? {remains: orb.remains.id} : {},
    ...orb.mood ? {mood: orb.mood} : {},
  }
}

/** Independent of the graphics spare: sound may have come on since it was drawn. */
function prepareBurst(effect: PartyEffectId) {
  if (useGallery.getState().sound) {
    partyEffects[effect].prepareSound(SoundEngine.prepareContext())
  }
}
