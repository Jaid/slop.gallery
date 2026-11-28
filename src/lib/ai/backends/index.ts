import type {AiSettings} from '../settings.ts'
import type {AiBackend} from './base/AiBackend.ts'

import {OpenRouterBackend} from './OpenRouterBackend.ts'
import {ServiceBackend} from './ServiceBackend.ts'

/** The backend the page’s settings ask for: the Slop Gallery service at `?service_endpoint`, otherwise OpenRouter at `?openrouter_host` with the player’s `key`, which only OpenRouter itself gets. */
export function createAiBackend(settings: AiSettings, key: string): AiBackend {
  if (settings.service_endpoint) {
    return new ServiceBackend(settings, settings.service_endpoint)
  }
  return new OpenRouterBackend(settings, {
    origin: settings.openrouter_host,
    key,
  })
}

export type {AiBackend, Caption, CaptionOptions, MergeOptions, Speech, SpeechOptions} from './base/AiBackend.ts'
export {OpenRouterBackend} from './OpenRouterBackend.ts'
export {ServiceBackend} from './ServiceBackend.ts'
