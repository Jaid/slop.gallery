import type {AiBackend} from './base/AiBackend.ts'

/** what serves an `?ai_host`: a Slop Gallery service, or OpenRouter’s API */
export type AiEngine = AiBackend['id']

/** what a Slop Gallery service names as its `engine` when its base URL is asked for JSON */
export const serviceEngine = 'slop-gallery-service'

/** how long the identification waits for an answer before it takes the host for OpenRouter’s API */
const identificationTimeout = 5000

/** What serves the base URL `base`, as told by a `GET` of it asking for JSON: a Slop Gallery service, which answers `{"engine": "slop-gallery-service", …}`, or otherwise a server of OpenRouter’s API, like an OpenRouter proxy, whatever else it answers, also when it can’t be reached or takes longer than 5 s. */
export default async function identifyEngine(base: string): Promise<AiEngine> {
  try {
    // Accept is safelisted, which keeps this a simple request in CORS terms, without a preflight.
    const response = await fetch(base, {
      headers: {Accept: 'application/json'},
      signal: AbortSignal.timeout(identificationTimeout),
    })
    if (!response.ok) {
      return 'openrouter'
    }
    const told = await response.json() as {engine?: unknown} | null
    return told?.engine === serviceEngine ? 'service' : 'openrouter'
  } catch {
    // A server of OpenRouter’s API may answer its root with anything but JSON, or without CORS like OpenRouter itself, which fails like being unreachable.
    return 'openrouter'
  }
}
