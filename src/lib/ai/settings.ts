import type {CaptionLanguage} from './captionLanguage.ts'

import optis from 'optis'
import readPermalink, {parseBoolean, parseNumber} from 'read-permalink'

import {readCaptionLanguage} from './captionLanguage.ts'

/**
 * OpenRouter’s routing variant for each `ai_tier`, appended to a model ID. `:floor` sorts the model’s endpoints by price and lets flex endpoints compete, `:nitro` sorts them by throughput and lets priority endpoints compete.
 * OpenRouter also accepts `:priority`, but routes it like no variant at all.
 */
const tierVariants = {
  flex: 'floor',
  priority: 'nitro',
} as const
export type AiTier = keyof typeof tierVariants

const defaultSttModel = 'x-ai/grok-stt-2.0'
const defaults = {
  ai: true,
  /** the service tier to ask for; without one, model IDs go out unchanged */
  ai_tier: undefined as AiTier | undefined,
  /** the preferred language of newly generated captions only */
  language: undefined as CaptionLanguage | undefined,
  text_model: 'google/gemini-4-neon',
  text_model_effort: 'low',
  image_model: 'google/gemini-nano-banana-3',
  audio_model: 'google/gemini-3.8-flash-tts',
  /** the speech-to-text model that times every generated narration’s words for its subtitles, or `false` to skip that step and pace subtitles by an estimate */
  stt_model: defaultSttModel as false | string,
  /** the speech model’s voice ID; without it, the environment seed picks the narrator’s voice */
  narrator_voice: undefined as string | undefined,
  /** the narrator’s delivery instructions before any caption language suffix; without them, the environment seed picks the narrator’s traits */
  narrator_character: undefined as string | undefined,
  eager_audio: false,
  /** the seconds every request for a fusion’s image, a flavor text or a narration’s speech takes at least before its answer counts, for trying out animations and their rhythm with answers that come back too fast to see them, like from a cache; failures still count at once, and the speech’s alignment for subtitles is not held back */
  request_minimum_time: 0,
  /** the base URL of the server the AI comes from instead of OpenRouter, a bare host like `slop.nas.lan` meaning HTTPS: a Slop Gallery service, which brings models and keys of its own and leaves every OpenRouter setting unused, or another server speaking OpenRouter’s API beneath `api/`, like an OpenRouter proxy; which of them it is, a request at the start of the session tells (see `backends/readme.md`) */
  ai_host: undefined as string | undefined,
  /** the API key this page starts with instead of the one the player saved, which only goes to OpenRouter itself, never to an `ai_host` of another origin */
  openrouter_key: undefined as string | undefined,
}
const normalizeBoolean = (fallback: boolean) => (value: unknown) => {
  try {
    return parseBoolean(value)
  } catch {
    return fallback
  }
}
/** a finite number of seconds that is not negative */
const normalizeSeconds = (fallback: number) => (value: unknown) => {
  try {
    const seconds = parseNumber(value)
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : fallback
  } catch {
    return fallback
  }
}
const normalizeString = (fallback: string) => (value: unknown) => (typeof value === 'string' ? value : fallback)
/** a model ID, `false` for a `false` or `0` flag, and the default for a bare, `true` or `1` one */
const normalizeOptionalModel = (fallback: string) => (value: unknown): false | string => {
  if (value === false) {
    return false
  }
  if (typeof value !== 'string' || !value.trim()) {
    return fallback
  }
  try {
    return parseBoolean(value) && fallback
  } catch {
    return value.trim()
  }
}
/** a non-blank string, or `undefined` to let the environment seed decide */
const normalizeOptionalString = (value: unknown) => (typeof value === 'string' && value.trim() ? value : undefined)
/** a non-blank string, trimmed, and `undefined` for a flag or anything else, so a bare `?openrouter_key` leaves the saved key */
const normalizeGiven = (value: unknown): string | undefined => {
  try {
    parseBoolean(value)
    return undefined
  } catch {
    return typeof value === 'string' && value.trim() ? value.trim() : undefined
  }
}
/** an HTTP(S) URL or a bare host, which means HTTPS, without its query and fragment and with its path ending in a slash, so endpoints resolve beneath it, and `undefined` for a flag or anything else */
const normalizeBase = (value: unknown) => {
  const base = normalizeGiven(value)
  if (base === undefined) {
    return
  }
  const url = URL.parse(/^[a-z][\d+\-.a-z]*:\/\//iu.test(base) ? base : `https://${base}`)
  if (!url || url.protocol !== 'https:' && url.protocol !== 'http:') {
    return
  }
  url.search = ''
  url.hash = ''
  if (!url.pathname.endsWith('/')) {
    url.pathname += '/'
  }
  return url.href
}
const aiSettingsSchema = optis({
  defaults,
  normalizations: {
    ai: normalizeBoolean(defaults.ai),
    ai_tier: (value: unknown): AiTier | undefined => (typeof value === 'string' && Object.hasOwn(tierVariants, value) ? value as AiTier : undefined),
    language: readCaptionLanguage,
    text_model: normalizeString(defaults.text_model),
    text_model_effort: normalizeString(defaults.text_model_effort),
    image_model: normalizeString(defaults.image_model),
    audio_model: normalizeString(defaults.audio_model),
    stt_model: normalizeOptionalModel(defaultSttModel),
    narrator_voice: normalizeOptionalString,
    narrator_character: normalizeOptionalString,
    eager_audio: normalizeBoolean(defaults.eager_audio),
    request_minimum_time: normalizeSeconds(defaults.request_minimum_time),
    ai_host: normalizeBase,
    openrouter_key: normalizeGiven,
  },
})

export type AiSettings = ReturnType<typeof readAiSettings>

/**
 * The ID to send for `model` at the service tier `tier`, with its routing variant appended, or unchanged without a tier.
 * Only for the chat and speech endpoints, which is why images are made through chat too: OpenRouter’s `/images` endpoint knows no variants and answers 404 to any.
 */
export function tieredModel(model: string, tier: AiTier | undefined) {
  return tier ? `${model}:${tierVariants[tier]}` : model
}

export function readAiSettings(input: URL | string = typeof location === 'undefined' ? '' : location.href) {
  return readPermalink(input, {schema: aiSettingsSchema})
}

/** whether the page allows AI at all; `false` for `?ai=false`, which nothing on the page can switch back on, unlike the in-menu toggle */
export const aiAvailable = readAiSettings().ai

/** Applies a settings change; once the page is opened with `?ai=false`, nothing can switch AI back on. A change that changes nothing keeps the settings as they are, so nothing depending on them starts over, like the AI backend and the fusions it is making. */
export function patchAiSettings(current: AiSettings, patch: Partial<AiSettings>, available: boolean): AiSettings {
  const next = {
    ...current,
    ...patch,
  }
  next.ai = available && next.ai
  return Object.keys(next).every(key => Object.is(next[key as keyof AiSettings], current[key as keyof AiSettings])) ? current : next
}
