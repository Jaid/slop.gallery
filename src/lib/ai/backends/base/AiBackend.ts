import type {ArtworkCrop} from '../../../gallery/artworkCrop.ts'
import type FusionRecipe from '../../../gallery/fusion/FusionRecipe.ts'
import type {CaptionLanguage} from '../../captionLanguage.ts'
import type {AiSettings} from '../../settings.ts'
import type {NarrationTiming} from 'use-narrator/core'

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
  /** the seed of the world the fusion happens in, which the service rolls the words of the recipe’s prompts in */
  seed: number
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
 * Where the gallery’s AI comes from: something that writes a work’s caption, merges a fusion’s ingredients into one image, paints a work’s X-ray and speaks a narration, picking the models, the prompts and the narrator’s voice itself.
 * Each answer is checked only as far as the gallery needs to take it, like an image actually being one; what to do with it, like holding it back for `?request_minimum_time` or giving up after a while, is up to the caller.
 */
export abstract class AiBackend {
  /** what the menu calls the backend */
  abstract readonly title: string

  constructor(protected readonly settings: AiSettings) {}

  /** Writes the caption of a work showing `image`. What comes back is the backend’s word, which the caller checks field by field. */
  abstract caption(image: Blob, options: CaptionOptions): Promise<Partial<Caption>>

  /** Merges the ingredients of `recipe` into the image of the fusion’s result, by the prompts of its recipes in the world of `seed`: the images the model answered with, the result’s picture first, then whatever was drawn of it, like the light map of a Christmas Orb’s result or the ghost map of a Spook Orb’s (see `answerRoles` of the canvas materials’ image maps). */
  abstract merge(recipe: FusionRecipe, options: MergeOptions): Promise<Array<Blob>>

  /** Speaks a narration’s `text`, a caption’s in its requested `language` where it has one, with when its words are spoken where the backend tells. */
  abstract speak(text: string, options: SpeechOptions): Promise<Speech>

  /** Paints the X-ray of a work showing `image` for `?xray_engine=ai`: a grayscale radiograph of the picture as a robot’s scanners would see it, lined up with it. */
  abstract xray(image: Blob, options: XrayOptions): Promise<Blob>
}
