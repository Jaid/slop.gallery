import type {AiSettings} from './ai/settings.ts'
import type {Portrait, ThrownItem} from './gallery.ts'
import type {FusionImpact} from './gallery/fusion/Fusion.ts'

import {useEffect, useMemo, useState} from 'react'

import {createAiBackend} from './ai/backends/index.ts'
import GalleryDirector from './ai/GalleryDirector.ts'
import {aiAvailable, patchAiSettings, readAiSettings} from './ai/settings.ts'
import {attachNarration} from './audio/narration.ts'
import SoundEngine from './audio/SoundEngine.ts'
import {galleryEvents, notify, useGallery} from './gallery.ts'
import {xrayEngine} from './xray/index.ts'

export default function useGalleryAI() {
  useEffect(attachNarration, [])
  const [params, setParamsState] = useState<AiSettings>(() => readAiSettings())
  const setParams = (patch: Partial<AiSettings>) => setParamsState(current => patchAiSettings(current, patch, aiAvailable))
  // A change that changes nothing keeps the settings, so the backend and the director with its fusions in progress only start over on a real one.
  const backend = useMemo(() => createAiBackend(params), [params])
  useEffect(() => attachDirector(new GalleryDirector(params, backend)), [backend, params])
  return {
    /** whether the page allows AI at all; `false` for `?ai=false`, which also hides every AI option */
    available: aiAvailable,
    /** the Slop Gallery service the AI comes from */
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
