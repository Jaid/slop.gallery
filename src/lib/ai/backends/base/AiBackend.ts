import type FusionRecipe from '../../../gallery/fusion/FusionRecipe.ts'
import type {CaptionLanguage} from '../../captionLanguage.ts'
import type {ArtworkCrop} from '../../cropDecision.ts'
import type {AiSettings} from '../../settings.ts'
import type {NarrationTiming} from 'use-narrator/core'

import {narratorCharacter, narratorVoice} from '../../../audio/narratorCharacter.ts'
import {environmentSeed} from '../../../gameSeed.ts'
import {captionLanguages} from '../../captionLanguage.ts'

/** what a work’s placard tells, as its flavor text makes it up */
export type Caption = {
  /** who or what made the work */
  creator: string
  /** the work’s region of interest, for the thumbnail and portal rather than the placard */
  crop: ArtworkCrop
  description: string
  title: string
  /** when it was made, as a guess */
  year: number
}
export type CaptionOptions = {
  /** called with what the caption tells so far, for a backend that streams it */
  onPartial?: (caption: Partial<Caption>) => void
  signal: AbortSignal
}
export type MergeOptions = {
  /** width divided by height of the hung portrait, the shape the result should come close to */
  aspect: number
  signal: AbortSignal
}
export type SpeechOptions = {
  /** the language requested for this caption, if any */
  language?: CaptionLanguage
  signal: AbortSignal
}
export type XrayOptions = {
  /** width divided by height of the work, the shape the X-ray should come close to */
  aspect: number
  signal: AbortSignal
}
/** a narration’s spoken audio, along with when its words are spoken, if the backend told */
export type Speech = {
  audio: Blob
  timing?: NarrationTiming
}

/**
 * Where the gallery’s AI comes from: something that writes a work’s caption, merges a fusion’s ingredients into one image, paints a work’s X-ray and speaks a narration.
 * Each answer is checked only as far as the gallery needs to take it, like an image actually being one; what to do with it, like holding it back for `?request_minimum_time` or giving up after a while, is up to the caller.
 */
export abstract class AiBackend {
  /** the model writing captions, which telemetry records, unless only the backend knows it */
  abstract readonly captionModel: string | undefined
  /** the narrator’s delivery instructions: the page’s `?narrator_character`, otherwise the traits the environment seed picks */
  readonly character: string
  /** whether requests can go out at all, like to OpenRouter with a key */
  abstract readonly connected: boolean
  /** where images and texts go, as the menu names it */
  abstract readonly host: string
  abstract readonly id: 'openrouter' | 'service'
  /** what the menu calls the backend */
  abstract readonly title: string
  /** the narrator’s voice: the page’s `?narrator_voice`, otherwise the one the environment seed picks */
  readonly voice: string

  constructor(protected readonly settings: AiSettings) {
    this.character = settings.narrator_character ?? narratorCharacter(environmentSeed)
    this.voice = settings.narrator_voice ?? narratorVoice(environmentSeed)
  }

  /** Times the words of `text` in `audio`, the speech of a narration that came without a timing, or tells nothing where the backend can’t, which leaves the subtitles to an estimate. */
  abstract align(audio: Blob, text: string, options: SpeechOptions): Promise<NarrationTiming | undefined>

  /** Writes the caption of a work showing `image`. What comes back is the backend’s word, which the caller checks field by field. */
  abstract caption(image: Blob, options: CaptionOptions): Promise<Partial<Caption>>

  /** Only a caption written in a requested language steers the narrator toward it, never the intro or an existing story. */
  protected characterFor(language?: CaptionLanguage) {
    return language ? `${this.character}, ${captionLanguages[language]} speaking` : this.character
  }

  /** Merges the ingredients of `recipe` into the image of the fusion’s result: the images the model answered with, in their order, the result’s image and whatever it drew along with it, like the light map of a Christmas Orb’s result or the ghost map of a Spook Orb’s (see `answerRoles` of the canvas materials’ image maps). */
  abstract merge(recipe: FusionRecipe, options: MergeOptions): Promise<Array<Blob>>

  /** Speaks a narration’s `text` in the narrator’s {@link voice} and {@link character}. */
  abstract speak(text: string, options: SpeechOptions): Promise<Speech>

  /** Paints the X-ray of a work showing `image` for `?xray_engine=ai`: a grayscale radiograph of the picture as a robot’s scanners would see it, lined up with it, see `xrayPrompt`. */
  abstract xray(image: Blob, options: XrayOptions): Promise<Blob>
}
