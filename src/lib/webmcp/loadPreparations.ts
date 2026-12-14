import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {PortraitFrameId} from '#src/frames/index.ts'
import type {Prepared} from '#src/lib/gallery/preparation/index.ts'
import type {MoodId} from '#src/moods/index.ts'
import type {PartyEffectId} from '#src/party_effects/index.ts'

import {canvasMaterialIds, isCanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import {frameIdOf, portraitFrame} from '#src/frames/index.ts'
import {frameIds} from '#src/frames/lib/frameParameter.ts'
import FusionSound from '#src/lib/audio/FusionSound.ts'
import SoundEngine from '#src/lib/audio/SoundEngine.ts'
import CanvasMaterialPreparation from '#src/lib/gallery/preparation/CanvasMaterialPreparation.tsx'
import FramePreparation from '#src/lib/gallery/preparation/FramePreparation.tsx'
import FusionPreparation from '#src/lib/gallery/preparation/FusionPreparation.tsx'
import {prepare} from '#src/lib/gallery/preparation/index.ts'
import {useGallery} from '#src/lib/gallery/store.ts'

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
  /** its id, like the orb `frost`, the frame `louis` or the canvas material `linen` */
  id: string
}
export type CanvasMaterialLoad = PreparationLoad & {
  canvasMaterial: CanvasMaterialId
}
export type FrameLoad = PreparationLoad & {
  /** the frame it prepares, which `?frame` puts in the place of every other */
  frame: PortraitFrameId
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

/** Prepares the frame `id` ahead of the first work wearing it, or the one `?frame` puts on every work; see the `load_frame` tool. */
export function loadFrame({id}: LoadInput): FrameLoad {
  if (!frameIds.includes(id as PortraitFrameId)) {
    throw new Error(`There is no frame “${id}”. Frames: ${frameIds.join(', ')}.`)
  }
  const frame = portraitFrame(id as PortraitFrameId)
  const worn = frameIdOf(frame)
  return {
    ...answer(prepare(`frame-${worn}`, (key, preparation) => new FramePreparation(key, preparation, frame))),
    frame: worn,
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

/** Prepares everything the orb of the kind `id` brings to the world in this page’s game, including the glass of a ball yet to arrive, which a pickup skips; see the `load_orb` tool. */
export async function loadOrb({id}: LoadInput): Promise<OrbLoad> {
  const [{orbs}, {prepareOrb}] = await Promise.all([import('#src/orbs/index.ts'), import('#src/lib/gallery/preparation/OrbPreparation.tsx')])
  const orb = orbs.find(candidate => candidate.id === id)
  if (!orb) {
    throw new Error(`There is no orb “${id}”. Orbs: ${orbs.map(candidate => candidate.id).join(', ')}.`)
  }
  const prepared = prepareOrb(orb)
  const {canvasMaterial, contents, effect, frame} = prepared.preparation
  return {
    ...answer(prepared),
    orb: orb.id,
    ...frame ? {frame: frameIdOf(frame)} : {},
    ...canvasMaterial ? {canvasMaterial} : {},
    ...effect ? {effect} : {},
    contents: contents !== undefined,
    ...orb.remains ? {remains: orb.remains.id} : {},
    ...orb.mood ? {mood: orb.mood} : {},
  }
}
