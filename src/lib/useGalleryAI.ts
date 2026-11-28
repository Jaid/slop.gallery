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

export default function useGalleryAI() {
  useEffect(attachNarration, [])
  const [params, setParamsState] = useState<AiSettings>(() => readAiSettings())
  const setParams = (patch: Partial<AiSettings>) => setParamsState(current => patchAiSettings(current, patch, aiAvailable))
  const key = useGallery(s => s.apiKey)
  // A change that changes nothing keeps the settings, so the backend and the director with its fusions in progress only start over on a real one.
  const backend = useMemo(() => createAiBackend(params, key), [params, key])
  useEffect(() => {
    useGallery.setState({ai: params.ai})
  }, [params.ai])
  useEffect(() => {
    const director = new GalleryDirector(params, backend)
    const imported = (event: Event) => void director.flavor((event as CustomEvent<Portrait>).detail).catch(() => notify('The label could not be prepared.'))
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
    galleryEvents.addEventListener('imported', imported)
    galleryEvents.addEventListener('narrate', narrate)
    galleryEvents.addEventListener('fusion', fuse)
    galleryEvents.addEventListener('item-fusion', fuseItem)
    return () => {
      unsubscribe()
      galleryEvents.removeEventListener('imported', imported)
      galleryEvents.removeEventListener('narrate', narrate)
      galleryEvents.removeEventListener('fusion', fuse)
      galleryEvents.removeEventListener('item-fusion', fuseItem)
      director.dispose()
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
