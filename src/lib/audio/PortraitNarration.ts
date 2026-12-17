import type {AiBackend} from '../ai/backends/index.ts'
import type {AiSettings} from '../ai/settings.ts'
import type {Portrait} from '../gallery/types.ts'
import type {AudioHandle, Narrator} from 'use-narrator/core'

import {noop} from 'es-toolkit'
import {SpeechCache} from 'use-narrator/core'

import {readCaptionLanguage} from '../ai/captionLanguage.ts'
import withMinimumTime from '../ai/minimumTime.ts'
import {notify} from '../gallery/actions.ts'
import {isTellable} from '../gallery/portraitFlavor.ts'
import {useGallery} from '../gallery/store.ts'
import {withCaption} from '../gallery/withheldCaption.ts'
import {intro} from './intro.ts'
import {narrator} from './narration.ts'
import transcriptFor from './transcript.ts'

type Story = Pick<Portrait, 'captionLanguage' | 'description' | 'id' | 'title'> & Partial<Pick<Portrait, 'fusing' | 'narration' | 'pending' | 'source' | 'withheld'>>
type Request = {
  controller: AbortController
  handle?: AudioHandle
  story?: Story
}
function storyFor(id: string): Story | undefined {
  return id === intro.id ? intro : useGallery.getState().portraits.find(p => p.id === id)
}
/** The story of the work with the id once it is done: its caption written, its name plate rolled to whatever it withheld of it meanwhile, and no fusion holding it. */
function waitForStory(id: string, signal: AbortSignal): Promise<Story> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    let unsubscribe = noop
    const abort = () => {
      unsubscribe()
      signal.removeEventListener('abort', abort)
      reject(signal.reason)
    }
    const check = () => {
      const story = storyFor(id)
      if (!story) {
        unsubscribe()
        signal.removeEventListener('abort', abort)
        reject(new Error('The artwork no longer exists.'))
      } else if (!story.pending && !story.fusing && !story.withheld) {
        unsubscribe()
        signal.removeEventListener('abort', abort)
        resolve(story)
      }
    }
    unsubscribe = useGallery.subscribe(check)
    signal.addEventListener('abort', abort, {once: true})
    if (signal.aborted) {
      abort()
    } else {
      check()
    }
  })
}

/** Portrait-specific label readiness and generation policy; no audio elements, UI state or playback scheduling. */
export default class PortraitNarration {
  private cache: SpeechCache
  private lifetime = new AbortController
  private requests = new Map<string, Request>
  private unsubscribe: () => void

  constructor(private readonly settings: AiSettings, private readonly backend: AiBackend, private readonly target: Narrator = narrator) {
    this.cache = new SpeechCache(async (speech, signal) => {
      const speaking = AbortSignal.any([signal, AbortSignal.timeout(90_000)])
      // Only the speech is held back, not an alignment after it; a timing that comes along with the speech is held back with it.
      const spoken = await withMinimumTime(backend.speak(speech.text, {
        language: readCaptionLanguage(speech.lang),
        signal: speaking,
      }), settings.request_minimum_time, speaking)
      if (spoken.timing) {
        return spoken
      }
      // Subtitles follow the words when this works and fall back to an estimate when it doesn’t, so it never holds the narration back for long.
      try {
        const timing = await backend.align(spoken.audio, speech.text, {signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])})
        return timing ? {
          ...spoken,
          timing,
        } : spoken
      } catch (error) {
        signal.throwIfAborted()
        console.warn('The narration could not be aligned for subtitles.', error)
        return spoken
      }
    })
    this.unsubscribe = useGallery.subscribe(() => {
      for (const [id, request] of this.requests) {
        const current = storyFor(id)
        const previous = request.story
        if (!current || previous && (current.title !== previous.title || current.description !== previous.description || current.captionLanguage !== previous.captionLanguage || current.source !== previous.source || current.narration !== previous.narration || current.pending || current.fusing)) {
          request.controller.abort('Artwork changed')
        }
      }
    })
  }

  dispose() {
    this.unsubscribe()
    this.stop()
    this.lifetime.abort()
    this.cache.dispose()
  }

  /** Reads the story of the work with the id, or of the intro, as soon as its label is done; a work with nothing to read and no flavor text on its way is left unread. */
  enqueue(id: string): AudioHandle | undefined {
    const story = storyFor(id)
    if (!story || !useGallery.getState().sound || this.lifetime.signal.aborted || !isTellable(story) && !story.pending && !story.fusing) {
      return
    }
    const existing = this.requests.get(id)
    if (existing?.handle && !existing.controller.signal.aborted && this.target.queue.has(existing.handle.id)) {
      return existing.handle
    }
    const request: Request = {controller: new AbortController}
    this.requests.set(id, request)
    const handle = this.target.push(async signal => {
      const ready = await waitForStory(id, signal)
      signal.throwIfAborted()
      // A flavor text that failed leaves nothing to read, which goes without a word, as the failure told already.
      if (!isTellable(ready)) {
        request.controller.abort('Nothing to read')
        signal.throwIfAborted()
        throw new Error('The artwork has nothing to read.')
      }
      request.story = ready
      const text = transcriptFor(ready)
      return ready.narration ? {
        ...ready.narration,
        title: ready.title,
        text,
      } : {
        text,
        title: ready.title,
        rate: 0.91,
        synthesize: this.settings.ai && this.backend.connected ? this.synthesizer(ready.captionLanguage) : 'browser' as const,
      }
    }, {
      id,
      title: story.title,
      key: `portrait:${id}`,
      signal: AbortSignal.any([this.lifetime.signal, request.controller.signal]),
    })
    request.handle = handle
    void handle.finished.then(() => {
      if (this.requests.get(id) === request) {
        this.requests.delete(id)
      }
    }).catch(error => {
      console.error('Portrait narration cleanup failed.', error)
    })
    return handle
  }

  /** Waiting jobs observe label completion directly. This hook is only for optional eager generation, of the story as it reads once the work’s name plate has rolled to whatever it withholds of its caption. */
  ready(id: string) {
    const story = storyFor(id)
    if (!story || !isTellable(story) || !this.settings.eager_audio || !this.settings.ai || !this.backend.connected || !useGallery.getState().sound || story.narration || story.pending || story.fusing || this.lifetime.signal.aborted) {
      return
    }
    void this.synthesizer(story.captionLanguage)({
      text: transcriptFor(withCaption(story)),
      rate: 0.91,
    }, this.lifetime.signal).catch(() => {
      if (!this.lifetime.signal.aborted) {
        notify('The story could not be prepared.')
      }
    })
  }

  stop() {
    for (const request of this.requests.values()) {
      request.controller.abort()
    }
    this.requests.clear()
  }

  /** Include the language in the AI speech cache key without changing the browser fallback. */
  private synthesizer(language: Story['captionLanguage']): SpeechCache['synthesize'] {
    return language ? (speech, signal) => this.cache.synthesize({
      ...speech,
      lang: language,
    }, signal) : this.cache.synthesize
  }
}
