import type {AiSettings} from '../settings.ts'
import type {AiBackend} from './base/AiBackend.ts'

import {ServiceBackend} from './ServiceBackend.ts'

/** The Slop Gallery service the page’s settings name with `?ai_host`, the NAS’s by default. */
export function createAiBackend(settings: AiSettings): AiBackend {
  return new ServiceBackend(settings, settings.ai_host)
}

export type {AiBackend, Caption, CaptionOptions, MergeOptions, Speech, SpeechOptions, XrayOptions} from './base/AiBackend.ts'
export {ServiceBackend} from './ServiceBackend.ts'
