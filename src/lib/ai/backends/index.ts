import type {AiSettings} from '../settings.ts'
import type {AiBackend} from './base/AiBackend.ts'
import type {AiEngine} from './identifyEngine.ts'

import {OpenRouterBackend} from './OpenRouterBackend.ts'
import {ServiceBackend} from './ServiceBackend.ts'

/** The backend the page’s settings ask for, given the `engine` that `identifyEngine` told serves `?ai_host`: the Slop Gallery service there, otherwise OpenRouter’s API there or at OpenRouter itself with the player’s `key`, which only OpenRouter itself gets. */
export function createAiBackend(settings: AiSettings, key: string, engine: AiEngine = 'openrouter'): AiBackend {
  if (settings.ai_host && engine === 'service') {
    return new ServiceBackend(settings, settings.ai_host)
  }
  return new OpenRouterBackend(settings, {
    base: settings.ai_host,
    key,
  })
}

export type {AiBackend, Caption, CaptionOptions, MergeOptions, Speech, SpeechOptions} from './base/AiBackend.ts'
export type {AiEngine} from './identifyEngine.ts'
export {default as identifyEngine, serviceEngine} from './identifyEngine.ts'
export {OpenRouterBackend} from './OpenRouterBackend.ts'
export {ServiceBackend} from './ServiceBackend.ts'
