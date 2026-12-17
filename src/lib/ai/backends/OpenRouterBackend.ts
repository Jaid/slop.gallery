import type FusionRecipe from '../../gallery/fusion/FusionRecipe.ts'
import type {OpenRouterAccess} from '../openRouterAccess.ts'
import type {AiSettings} from '../settings.ts'
import type {CaptionOptions, MergeOptions, SpeechOptions, XrayOptions} from './base/AiBackend.ts'

import {requestedRatio} from '../imageRatios.ts'
import {letterbox, letterboxOf, unletterbox} from '../letterbox.ts'
import {modelImageSize} from '../modelImage.ts'
import NarrationAligner from '../NarrationAligner.ts'
import NarrationGenerator from '../NarrationGenerator.ts'
import {hasAccess, isProxied, openRouterBase} from '../openRouterAccess.ts'
import {tieredModel} from '../settings.ts'
import xrayImage from '../xrayImage.ts'
import {xrayPrompt} from '../xrayPrompt.ts'
import {AiBackend} from './base/AiBackend.ts'

/** the reasoning efforts `?text_model_effort` takes, anything else meaning `low` */
const efforts = ['high', 'low', 'medium', 'minimal', 'none'] as const
type Effort = typeof efforts[number]

/**
 * OpenRouter’s API, or another server of it, like a proxy (`?ai_host`), with the models the page’s settings name: `?text_model` captions, `?image_model` merges and paints X-rays, `?audio_model` speaks and `?stt_model` times the speech for subtitles.
 * Captions, merges and X-rays go through the AI SDK, which only loads with the first of them; speech gets by with plain HTTP.
 */
export class OpenRouterBackend extends AiBackend {
  readonly id = 'openrouter'
  readonly title = 'OpenRouter'
  private readonly aligner: NarrationAligner | undefined
  private readonly speaker: NarrationGenerator

  constructor(settings: AiSettings, readonly access: OpenRouterAccess) {
    super(settings)
    this.speaker = new NarrationGenerator(access, tieredModel(settings.audio_model, settings.ai_tier), this.voice)
    this.aligner = settings.stt_model === false ? undefined : new NarrationAligner(access, settings.stt_model)
  }

  get captionModel() {
    return tieredModel(this.settings.text_model, this.settings.ai_tier)
  }

  /** a host that adds its own key, or OpenRouter with one */
  get connected() {
    return hasAccess(this.access)
  }

  /** OpenRouter itself, or the host of another origin serving its API */
  get host() {
    if (this.keyed) {
      return 'OpenRouter'
    }
    return openRouterBase(this.access).host
  }

  /** whether the player’s key goes along, which only OpenRouter itself ever gets; another host adds its own */
  get keyed() {
    return !isProxied(this.access)
  }

  /** Times the speech by `?stt_model` with word timestamps, unless that is `false`. */
  async align(audio: Blob, text: string, {signal}: SpeechOptions) {
    return this.aligner?.align(audio, text, {signal})
  }

  async caption(image: Blob, {onPartial, signal}: CaptionOptions) {
    const {default: FlavorGenerator} = await import('../FlavorGenerator.ts')
    const effort = efforts.includes(this.settings.text_model_effort as Effort) ? this.settings.text_model_effort as Effort : 'low'
    const generator = new FlavorGenerator(this.access, this.captionModel, effort, this.settings.language)
    return generator.generate(image, {
      onPartial,
      signal,
    })
  }

  async merge(recipe: FusionRecipe, {aspect, signal}: MergeOptions) {
    const {default: FusionGenerator} = await import('../FusionGenerator.ts')
    const generator = new FusionGenerator(this.access, this.settings.image_model, this.settings.ai_tier)
    return generator.generate(await recipe.content(), {
      aspect,
      signal,
    })
  }

  async speak(text: string, {language, signal}: SpeechOptions) {
    return {audio: await this.speaker.generate(text, {
      signal,
      character: this.characterFor(language),
    })}
  }

  /**
   * Asks `?image_model` for the X-ray in the gallery’s own words (`xrayPrompt`), taking the first image it answers with.
   * An image whose shape the model’s ratios miss goes onto a black canvas of its closest one, and the X-ray is cut back out of the answer, so it lines up with the work: stretched over a 1:2 work, the 9:16 X-ray Nano Banana 3 drew of it came out 11% too narrow, as it kept the work’s proportions in a wider frame (15.12.2026).
   */
  async xray(image: Blob, {aspect, signal}: XrayOptions) {
    const model = this.settings.image_model
    const [{default: FusionGenerator}, scaled] = await Promise.all([import('../FusionGenerator.ts'), xrayImage(image)])
    const bytes = await scaled.bytes()
    const size = modelImageSize(bytes)
    // the image’s own shape, the work’s
    const shape = size ? size.width / size.height : aspect
    const ratio = requestedRatio(model, shape)
    const box = size && ratio ? letterboxOf(size, ratio) : undefined
    const sent = box ? await letterbox(scaled, box) : scaled
    const generator = new FusionGenerator(this.access, model, this.settings.ai_tier)
    const [xray] = await generator.generate({
      images: [box ? await sent.bytes() : bytes],
      text: xrayPrompt,
    }, {
      aspect: box ? box.width / box.height : shape,
      signal,
    })
    return box ? unletterbox(xray, box) : xray
  }
}
