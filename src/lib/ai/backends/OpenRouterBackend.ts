import type FusionRecipe from '../../gallery/fusion/FusionRecipe.ts'
import type {OpenRouterAccess} from '../openRouterAccess.ts'
import type {AiSettings} from '../settings.ts'
import type {CaptionOptions, MergeOptions, SpeechOptions} from './base/AiBackend.ts'

import NarrationAligner from '../NarrationAligner.ts'
import NarrationGenerator from '../NarrationGenerator.ts'
import {hasAccess, isProxied, openRouterOrigin} from '../openRouterAccess.ts'
import {tieredModel} from '../settings.ts'
import {AiBackend} from './base/AiBackend.ts'

/** the reasoning efforts `?text_model_effort` takes, anything else meaning `low` */
const efforts = ['high', 'low', 'medium', 'minimal', 'none'] as const
type Effort = typeof efforts[number]

/**
 * OpenRouter’s API, or another origin serving it, like a proxy (`?openrouter_host`), with the models the page’s settings name: `?text_model` captions, `?image_model` merges, `?audio_model` speaks and `?stt_model` times the speech for subtitles.
 * Captions and merges go through the AI SDK, which only loads with the first of them; speech gets by with plain HTTP.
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
    const origin = new URL(this.access.origin ?? openRouterOrigin)
    return origin.host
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
    const generator = new FlavorGenerator(this.access, this.captionModel, effort)
    return generator.generate(image, onPartial, signal)
  }

  async merge(recipe: FusionRecipe, {aspect, signal}: MergeOptions) {
    const {default: FusionGenerator} = await import('../FusionGenerator.ts')
    const generator = new FusionGenerator(this.access, this.settings.image_model, this.settings.ai_tier)
    return generator.generate(await recipe.content(), {
      aspect,
      signal,
    })
  }

  async speak(text: string, {signal}: SpeechOptions) {
    return {audio: await this.speaker.generate(text, {
      signal,
      character: this.character,
    })}
  }
}
