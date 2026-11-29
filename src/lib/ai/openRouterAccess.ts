/** the origin of OpenRouter’s own API */
export const openRouterOrigin = 'https://openrouter.ai'

/** where requests to OpenRouter’s API go and how they authenticate */
export type OpenRouterAccess = {
  /** the base URL serving OpenRouter’s API beneath `api/`, OpenRouter’s own origin unless given, like that of a proxy or another server speaking the same API */
  base?: string
  /** the API key, which only ever goes to OpenRouter’s own origin; an empty string means there is none */
  key: string
}

/** the base URL serving OpenRouter’s API beneath `api/` for `access` */
export function openRouterBase(access: OpenRouterAccess) {
  return new URL(access.base ?? `${openRouterOrigin}/`)
}

/** whether `access` goes to a host other than OpenRouter itself, like an OpenRouter proxy, which never gets a key and has to add its own */
export function isProxied(access: OpenRouterAccess) {
  return openRouterBase(access).origin !== openRouterOrigin
}

/** whether requests can go out with `access`: to a host that adds its own key, or to OpenRouter with one */
export function hasAccess(access: OpenRouterAccess) {
  return isProxied(access) || access.key !== ''
}
