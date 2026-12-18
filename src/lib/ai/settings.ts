import type {CaptionLanguage} from './captionLanguage.ts'

import optis from 'optis'
import readPermalink, {parseBoolean, parseNumber} from 'read-permalink'

import {readCaptionLanguage} from './captionLanguage.ts'

/** the Slop Gallery service the gallery’s AI comes from unless `?ai_host` names another: the one on the NAS */
export const defaultAiHost = 'https://slop.nas.lan/'
const defaults = {
  ai: true,
  /** the preferred language of newly generated captions only */
  language: undefined as CaptionLanguage | undefined,
  eager_audio: false,
  /** the seconds every request for a fusion’s image, a flavor text or a narration’s speech takes at least before its answer counts, for trying out animations and their rhythm with answers that come back too fast to see them, like from a cache; failures still count at once */
  request_minimum_time: 0,
  /** the base URL of the Slop Gallery service the AI comes from, a bare host like `slop.nas.lan` meaning HTTPS, which picks the models and the narrator’s voice and keeps the keys itself (see `backends/readme.md`) */
  ai_host: defaultAiHost,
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
/** an HTTP(S) URL or a bare host, which means HTTPS, without its query and fragment and with its path ending in a slash, so endpoints resolve beneath it, and the default service for a flag or anything else */
const normalizeBase = (value: unknown) => {
  let given: string | undefined
  try {
    parseBoolean(value)
  } catch {
    given = typeof value === 'string' && value.trim() ? value.trim() : undefined
  }
  if (given === undefined) {
    return defaultAiHost
  }
  const url = URL.parse(/^[a-z][\d+\-.a-z]*:\/\//iu.test(given) ? given : `https://${given}`)
  if (!url || url.protocol !== 'https:' && url.protocol !== 'http:') {
    return defaultAiHost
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
    language: readCaptionLanguage,
    eager_audio: normalizeBoolean(defaults.eager_audio),
    request_minimum_time: normalizeSeconds(defaults.request_minimum_time),
    ai_host: normalizeBase,
  },
})

export type AiSettings = ReturnType<typeof readAiSettings>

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
