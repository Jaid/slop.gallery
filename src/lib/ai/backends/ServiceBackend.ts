import type FusionRecipe from '../../gallery/fusion/FusionRecipe.ts'
import type {AiSettings} from '../settings.ts'
import type {Caption, CaptionOptions, MergeOptions, Speech, SpeechOptions, XrayOptions} from './base/AiBackend.ts'
import type {NarrationTiming, RecognizedWord} from 'use-narrator/core'

import {EventSourceParserStream} from 'eventsource-parser/stream'
import {timingFromCharacters, timingFromWords} from 'use-narrator/core'

import {isArtworkCrop} from '../../gallery/artworkCrop.ts'
import captionImage from '../captionImage.ts'
import {modelImageType} from '../modelImage.ts'
import xrayImage from '../xrayImage.ts'
import {AiBackend} from './base/AiBackend.ts'

/** the most bytes a narration’s audio may have */
const maximumAudioSize = 25_000_000
/** A service sends a single file as it is and collects several parts in one form. */
const isForm = (response: Response) => /^multipart\/form-data(?:;|$)/iu.test(response.headers.get('content-type') ?? '')
/** the fields of a caption, each an event of the service’s answer */
const captionFields = ['title', 'description', 'creator', 'year', 'crop'] as const
const isCaptionField = (event: string | undefined): event is typeof captionFields[number] => captionFields.includes(event as typeof captionFields[number])
/** The message of an `error` event’s JSON `{"message": …}`, or its data as it is. */
const errorMessage = (data: string) => {
  try {
    const {message} = JSON.parse(data) as {message?: unknown}
    if (typeof message === 'string') {
      return message
    }
  } catch {}
  return data
}
const isSpan = (value: unknown) => value === null || Array.isArray(value) && value.length === 2 && value.every(Number.isFinite)
const isWord = (value: unknown): value is RecognizedWord => {
  const word = value as Partial<RecognizedWord> | null
  return typeof word?.word === 'string' && Number.isFinite(word.start) && Number.isFinite(word.end)
}

/** The timing of `text` from what the service told of it: one span per character of the text, or its words as spoken, which are mapped onto the text; nothing for anything else, which leaves the subtitles to an estimate. */
export function serviceTiming(text: string, told: unknown): NarrationTiming | undefined {
  if (!told || typeof told !== 'object') {
    return
  }
  const {characters, words} = told as Record<string, unknown>
  if (Array.isArray(characters) && characters.length === text.length && characters.every(isSpan)) {
    return timingFromCharacters(text, characters as Array<[number, number] | null>)
  }
  if (Array.isArray(words) && words.length && words.every(isWord)) {
    return timingFromWords(text, words)
  }
}

/**
 * A Slop Gallery service (`?ai_host`): an HTTP API made for the gallery, which picks its models, its prompts and the narrator’s voice and keeps its keys itself, so it gets none of them from the page, only what to work with. Every request is a multipart form posted to an endpoint beneath the service’s base URL, see `readme.md` next to this file.
 * Its speech comes timed where the service could time it.
 */
export class ServiceBackend extends AiBackend {
  readonly title = 'AI service'

  /** `base` is the service’s base URL, which ends in a slash */
  constructor(settings: AiSettings, readonly base: string) {
    super(settings)
  }

  /** Writes the caption from the service’s events, one per field as soon as its model wrote it, telling `onPartial` what it tells so far after each. */
  async caption(image: Blob, {onPartial, signal}: CaptionOptions) {
    const form = new FormData
    const attachment = await captionImage(image)
    form.append('image', attachment, `image.${attachment.type.split('/')[1]}`)
    if (this.settings.language) {
      form.append('language', this.settings.language)
    }
    const response = await this.post('caption', form, signal)
    if (!/^text\/event-stream(?:;|$)/iu.test(response.headers.get('content-type') ?? '')) {
      throw new TypeError('The AI service answered the caption without events.')
    }
    const caption: Record<string, unknown> = {}
    const body: ReadableStream<BufferSource> = response.body ?? new ReadableStream
    const events = body.pipeThrough(new TextDecoderStream).pipeThrough(new EventSourceParserStream)
    for await (const {data, event} of events) {
      if (event === 'error') {
        throw new Error(`The AI service failed the caption midway: ${errorMessage(data)}`)
      }
      // Events of other names, like ones a later service may add, are none of the caption’s.
      if (!isCaptionField(event)) {
        continue
      }
      try {
        const value: unknown = JSON.parse(data)
        if (event === 'crop' && !isArtworkCrop(value)) {
          continue
        }
        caption[event] = value
      } catch {
        if (event === 'crop') {
          continue
        }
        throw new TypeError(`The AI service answered the caption’s ${event} with no JSON.`)
      }
      onPartial?.({...caption})
    }
    if (!Object.keys(caption).some(field => field !== 'crop')) {
      throw new TypeError('The AI service answered the caption without any of its fields.')
    }
    return caption as Partial<Caption>
  }

  /** Posts the ingredients’ images, the recipes of their prompts with the world’s `seed` and the map the result’s canvas material reads, if any, whose words and models the service picks. */
  async merge(recipe: FusionRecipe, {aspect, seed, signal}: MergeOptions) {
    const form = new FormData
    const images = await recipe.modelImages()
    for (const [index, image] of images.entries()) {
      const type = modelImageType(image)!
      form.append('image', new Blob([new Uint8Array(image)], {type}), `ingredient-${index + 1}.${type.split('/')[1]}`)
    }
    for (const id of recipe.promptRecipes) {
      form.append('recipe', id)
    }
    form.append('seed', String(seed))
    const map = recipe.requestedMap
    if (map) {
      form.append('map', map)
    }
    form.append('aspect', String(aspect))
    const response = await this.post('paint', form, signal)
    // Like /voice, a file on its own or a form when there’s more. Read the entire list before the portal can show anything.
    const answer = isForm(response) ? await response.formData() : undefined
    const files: Array<Blob | string> = answer?.getAll('image') ?? [await response.blob()]
    if (!files.length || !files.every((file): file is Blob => file instanceof Blob && file.size > 0 && file.type.startsWith('image/'))) {
      throw new TypeError('The AI service answered the merge without an image.')
    }
    if (map && files.length < 2) {
      throw new TypeError(`The AI service answered the merge without its ${map} map.`)
    }
    return files
  }

  /** Posts the narration’s text and the language its caption was requested in, if any, which the service speaks in a voice of its own choosing. */
  async speak(text: string, {language, signal}: SpeechOptions): Promise<Speech> {
    const form = new FormData
    form.append('text', text)
    if (language) {
      form.append('language', language)
    }
    const response = await this.post('voice', form, signal)
    let audio: unknown
    let timing: unknown
    if (isForm(response)) {
      const answer = await response.formData()
      audio = answer.get('audio')
      const told = answer.get('timing')
      try {
        timing = told === null ? undefined : JSON.parse(typeof told === 'string' ? told : await told.text())
      } catch (error) {
        // The speech still plays, only without its words’ times.
        console.warn('The AI service answered the speech with a timing that is no JSON.', error)
      }
    } else {
      audio = await response.blob()
    }
    if (!(audio instanceof Blob) || !audio.type.startsWith('audio/')) {
      throw new TypeError('The AI service answered the speech without audio.')
    }
    if (!audio.size || audio.size > maximumAudioSize) {
      throw new RangeError('The AI service answered the speech with invalid audio.')
    }
    return {
      audio,
      timing: serviceTiming(text, timing),
    }
  }

  /** Asks `paint` for nothing but the X-ray map of the work’s image, which the service draws with models and words of its own and answers alone, in the image’s own shape. */
  async xray(image: Blob, {signal}: XrayOptions) {
    const form = new FormData
    form.append('image', await xrayImage(image), 'image.webp')
    form.append('map', 'xray')
    const response = await this.post('paint', form, signal)
    const answer = isForm(response) ? await response.formData() : undefined
    const [file] = answer?.getAll('image') ?? [await response.blob()]
    if (!(file instanceof Blob) || !file.size || !file.type.startsWith('image/')) {
      throw new TypeError('The AI service answered the X-ray without an image.')
    }
    return file
  }

  /** Posts `body` to the service’s `endpoint`, like `paint` beneath its base URL, and gives back its answer, which has to be a success. */
  private async post(endpoint: 'caption' | 'paint' | 'voice', body: FormData, signal: AbortSignal) {
    const url = new URL(endpoint, this.base)
    const response = await fetch(url.href, {
      method: 'POST',
      body,
      signal,
    })
    if (!response.ok) {
      const error = await response.text()
      throw new Error(`The AI service answered ${endpoint} with ${[response.status, response.statusText].filter(Boolean).join(' ')}: ${error.slice(0, 2000)}`)
    }
    return response
  }
}
