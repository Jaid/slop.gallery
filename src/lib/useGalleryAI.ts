import type {AiEngine} from './ai/backends/index.ts'
import type {AiSettings} from './ai/settings.ts'
import type {Portrait, ThrownItem} from './gallery.ts'
import type {FusionImpact} from './gallery/fusion/Fusion.ts'

import {useEffect, useMemo, useState} from 'react'

import {createAiBackend, identifyEngine} from './ai/backends/index.ts'
import GalleryDirector from './ai/GalleryDirector.ts'
import {aiAvailable, patchAiSettings, readAiSettings} from './ai/settings.ts'
import {attachNarration} from './audio/narration.ts'
import SoundEngine from './audio/SoundEngine.ts'
import {galleryEvents, notify, useGallery} from './gallery.ts'
import {telemetry} from './telemetry/index.ts'
import {xrayEngine} from './xray/index.ts'

/** the `?ai_host` to identify, none with `?ai=false`, which sends nothing anywhere */
const hostToIdentify = (settings: AiSettings) => (aiAvailable ? settings.ai_host : undefined)
/** the identification of every `?ai_host` this session asked about, so it asks each only once */
const identifications = new Map<string, Promise<AiEngine>>
/** What serves `host`, which the session asks only the first time and logs as it learns it. */
const identify = (host: string) => {
  let identification = identifications.get(host)
  if (!identification) {
    identification = identifyEngine(host).then(engine => {
      const url = new URL(host)
      telemetry?.event('ai.identified', {
        'ai.engine': engine,
        'ai.host': url.host,
      }, `Identified ${url.host} as ${engine === 'service' ? 'a Slop Gallery service' : 'a server of OpenRouter’s API'}`)
      return engine
    })
    identifications.set(host, identification)
  }
  return identification
}
export default function useGalleryAI() {
  useEffect(attachNarration, [])
  const [params, setParamsState] = useState<AiSettings>(() => readAiSettings())
  const setParams = (patch: Partial<AiSettings>) => setParamsState(current => patchAiSettings(current, patch, aiAvailable))
  const key = useGallery(s => s.apiKey)
  const engine = useAiEngine(hostToIdentify(params))
  // A change that changes nothing keeps the settings, so the backend and the director with its fusions in progress only start over on a real one.
  const backend = useMemo(() => engine && createAiBackend(params, key, engine), [engine, params, key])
  useEffect(() => {
    // The loading screen waits for the backend, so nothing asks for AI before it is there.
    if (backend) {
      return attachDirector(new GalleryDirector(params, backend))
    }
  }, [backend, params])
  return {
    /** whether the page allows AI at all; `false` for `?ai=false`, which also hides every AI option */
    available: aiAvailable,
    /** where the AI comes from, as the settings and the player’s key make it */
    backend,
    params,
    setParams,
  }
}

/** Hooks the director up to the player’s actions for as long as its settings last. */
export function attachDirector(director: GalleryDirector) {
  const flavor = (event: Event) => void director.flavor((event as CustomEvent<Portrait>).detail).catch(() => notify('The label could not be prepared.'))
  const narrate = (event: Event) => {
    director.narrator.enqueue((event as CustomEvent<string>).detail)
  }
  const fuse = (event: Event) => {
    const [a, b, impact] = (event as CustomEvent<[string, string, FusionImpact | undefined]>).detail
    void director.fuse(a, b, impact).catch(() => notify('The fusion could not be started.'))
  }
  const fuseItem = (event: Event) => {
    const {portrait, item, impact} = (event as CustomEvent<{
      impact?: FusionImpact
      item: ThrownItem
      portrait: string
    }>).detail
    void director.fuseItem(portrait, item, impact).catch(() => notify('The fusion could not be started.'))
  }
  const unsubscribe = useGallery.subscribe(s => {
    SoundEngine.existing()?.mute(!s.sound)
  })
  // With ?xray_engine=ai, the director paints what the curator’s eye and the placement preview see through a work.
  const detachXrays = xrayEngine.attach(director)
  galleryEvents.addEventListener('imported', flavor)
  galleryEvents.addEventListener('interpret', flavor)
  galleryEvents.addEventListener('narrate', narrate)
  galleryEvents.addEventListener('fusion', fuse)
  galleryEvents.addEventListener('item-fusion', fuseItem)
  useGallery.setState({ai: director.usingAi})
  return () => {
    unsubscribe()
    detachXrays()
    galleryEvents.removeEventListener('imported', flavor)
    galleryEvents.removeEventListener('interpret', flavor)
    galleryEvents.removeEventListener('narrate', narrate)
    galleryEvents.removeEventListener('fusion', fuse)
    galleryEvents.removeEventListener('item-fusion', fuseItem)
    useGallery.setState({ai: false})
    director.dispose()
  }
}

/** What serves `host`: OpenRouter at once without one, otherwise the engine its identification tells, which the session asks for as it starts, `undefined` until it has. */
function useAiEngine(host: string | undefined) {
  const [told, setTold] = useState<{
    engine: AiEngine
    host: string
  }>()
  useEffect(() => {
    if (!host) {
      return
    }
    let current = true
    const learn = (engine: AiEngine) => {
      if (current) {
        setTold({
          engine,
          host,
        })
      }
    }
    // An identification never fails on its own account, only where logging it does, which leaves the host to OpenRouter’s API like any other doubt.
    identify(host).then(learn).catch(() => learn('openrouter'))
    return () => {
      current = false
    }
  }, [host])
  if (!host) {
    return 'openrouter'
  }
  return told?.host === host ? told.engine : undefined
}
