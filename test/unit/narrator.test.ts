import type {AiSettings} from '../../src/lib/ai/settings.ts'

import {afterEach, beforeEach, expect, spyOn, test} from 'bun:test'

import {narrationState, Narrator} from 'use-narrator/core'

import {FakePlayback, flush} from '../../packages/use-narrator/packages/use-audio-queue/test/helpers.ts'
import {createAiBackend} from '../../src/lib/ai/backends/index.ts'
import {readAiSettings} from '../../src/lib/ai/settings.ts'
import {intro} from '../../src/lib/audio/intro.ts'
import PortraitNarration from '../../src/lib/audio/PortraitNarration.ts'
import {useGallery} from '../../src/lib/gallery/store.ts'
import {revealCaption, withholdCaption, writeCaption} from '../../src/lib/gallery/withheldCaption.ts'
import samplePortraits from './fixtures/portraits.ts'

const settings: AiSettings = readAiSettings('?ai_host=slop.test')
/** the service’s answer to speech: a form of the Opus `body` stands in for, untimed */
const voiceAnswer = (body = 'OggS') => {
  const answer = new FormData
  answer.append('audio', new Blob([body], {type: 'audio/ogg; codecs=opus'}), 'speech.opus')
  return new Response(answer)
}
let producer: PortraitNarration
let narrator: Narrator
let players: Array<FakePlayback>
let recordings: Array<unknown>
let spoken: Array<string>
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined
beforeEach(() => {
  players = []
  recordings = []
  spoken = []
  narrator = new Narrator({
    createAudio: reference => {
      recordings.push(reference)
      const player = new FakePlayback('audio')
      players.push(player)
      return player
    },
    createSpeech: speech => {
      spoken.push(speech.text)
      const player = new FakePlayback('speech')
      players.push(player)
      return player
    },
  })
  useGallery.setState({
    sound: true,
    narration: null,
    portraits: samplePortraits.map(p => ({
      ...p,
      narration: undefined,
    })),
  })
})
afterEach(() => {
  producer.dispose()
  narrator.dispose()
  fetchSpy?.mockRestore()
  fetchSpy = undefined
  useGallery.setState({
    sound: false,
    narration: null,
  })
})
const create = (overrides: Partial<AiSettings> = {}) => {
  const created: AiSettings = {
    ...settings,
    ai: false,
    ...overrides,
  }
  producer = new PortraitNarration(created, createAiBackend(created), narrator)
  return producer
}
/** the text fields of the form a speech request posted */
const fieldsOf = (init?: RequestInit): Partial<Record<string, string>> => Object.fromEntries([...(init!.body as FormData)].filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
test('pending portraits keep request order rather than replacing each other', async () => {
  create()
  useGallery.getState().update('goose', {pending: true})
  useGallery.getState().update('orange', {pending: true})
  producer.enqueue('goose')
  producer.enqueue('orange')
  await flush()
  expect(narrationState(narrator.getSnapshot())?.id).toBe('goose')
  expect(spoken).toHaveLength(0)
  useGallery.getState().update('orange', {
    pending: false,
    title: 'Orange ready',
  })
  await flush()
  expect(spoken).toHaveLength(0)
  useGallery.getState().update('goose', {
    pending: false,
    title: 'Goose ready',
  })
  await flush()
  expect(spoken[0]).toStartWith('Goose ready\n\n')
  players[0].end()
  await flush()
  expect(spoken[1]).toStartWith('Orange ready\n\n')
})
test('a narration asked for while the curator’s eye holds the name plate waits for the plate to roll to the new title, then reads it', async () => {
  create()
  useGallery.getState().update('goose', {
    pending: true,
    description: undefined,
  })
  withholdCaption('goose')
  writeCaption('goose', {
    title: 'Goose anew',
    description: 'A goose, written anew',
  })
  const handle = producer.enqueue('goose')!
  useGallery.getState().update('goose', {pending: false})
  await flush()
  expect(spoken).toHaveLength(0)
  expect(useGallery.getState().portraits.find(work => work.id === 'goose')?.title).toBe('His Unbothered Majesty')
  revealCaption('goose')
  await flush()
  expect(spoken[0]).toBe('Goose anew\n\nA goose, written anew.')
  players[0].end()
  expect(await handle.finished).toEqual({status: 'completed'})
})
test('a story prepared ahead reads the title the work withholds until its name plate has rolled to it', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(voiceAnswer())
  create({
    ai: true,
    eager_audio: true,
  })
  withholdCaption('goose')
  writeCaption('goose', {title: 'Goose anew'})
  producer.ready('goose')
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(fieldsOf(fetchSpy.mock.calls[0][1]).text).toStartWith('Goose anew\n\n')
})
test('stopping a waiting portrait prevents later label readiness from starting it', async () => {
  create()
  useGallery.getState().update('goose', {pending: true})
  const handle = producer.enqueue('goose')!
  await flush()
  producer.stop()
  useGallery.getState().update('goose', {pending: false})
  producer.ready('goose')
  await flush()
  const handleOutcome = await handle.finished
  expect(handleOutcome.status).toBe('cancelled')
  expect(spoken).toHaveLength(0)
  expect(narrator.getSnapshot().idle).toBe(true)
})
test('speech posts nothing but the story’s text to the service, which picks the voice, and caches successful generated audio', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(voiceAnswer())
  create({ai: true})
  const first = producer.enqueue('goose')!
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  const [url, request] = fetchSpy.mock.calls[0]
  expect(url).toBe('https://slop.test/voice')
  expect(Object.keys(fieldsOf(request))).toEqual(['text'])
  expect(fieldsOf(request).text).toStartWith('His Unbothered Majesty\n\n')
  expect(recordings[0]).toBeInstanceOf(Blob)
  players[0].end()
  await first.finished
  await flush()
  producer.enqueue('goose')
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(recordings).toHaveLength(2)
})
test('a caption’s language goes along with eager and queued speech alike without changing the intro or reusing an existing story’s audio', async () => {
  const requests: Array<Partial<Record<string, string>>> = []
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (_input: RequestInfo | URL, init?: RequestInit) => {
    const fields = fieldsOf(init)
    requests.push(fields)
    return voiceAnswer(fields.language ?? 'none')
  }) as typeof fetch)
  create({
    ai: true,
    eager_audio: true,
    language: 'de',
  })
  producer.ready(intro.id)
  producer.ready('goose')
  await flush()
  expect(requests[0]).not.toHaveProperty('language')
  expect(requests[1]).not.toHaveProperty('language')
  // The same words can sound different. A new interpretation with a language needs its own recording.
  writeCaption('goose', {captionLanguage: 'de'})
  producer.ready('goose')
  await flush()
  expect(requests[2]).toEqual({
    ...requests[1],
    language: 'de',
  })
  producer.enqueue('goose')
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(3)
  expect(await (recordings[0] as Blob).text()).toBe('de')
})
test('a failed speech provider falls back to browser speech in the shared queue', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Unavailable', {status: 503}))
  create({ai: true})
  producer.enqueue('goose')
  await flush()
  expect(spoken).toHaveLength(1)
  expect(narrationState(narrator.getSnapshot())).toMatchObject({
    id: 'goose',
    status: 'playing',
    source: 'browser',
  })
})
test('bundled narration is queued as a URL without a provider or redundant fetch', async () => {
  useGallery.setState({portraits: samplePortraits.map(p => ({...p}))})
  fetchSpy = spyOn(globalThis, 'fetch')
  create()
  producer.enqueue('goose')
  await flush()
  expect(recordings).toEqual(['/audio/goose.opus'])
  expect(narrationState(narrator.getSnapshot())?.timing).toBeUndefined()
  expect(fetchSpy).not.toHaveBeenCalled()
  expect(spoken).toHaveLength(0)
})
test('a manual label edit releases pending narration without waiting for the old generator', async () => {
  create()
  useGallery.getState().update('goose', {pending: true})
  producer.enqueue('goose')
  await flush()
  const state = useGallery.getState()
  state.commit(state.portraits.map(p => (p.id === 'goose' ? {
    ...p,
    title: 'My label',
    description: 'My story',
    pending: false,
  } : p)))
  await flush()
  expect(spoken).toEqual(['My label\n\nMy story.'])
  producer.ready('goose')
  await flush()
  expect(spoken).toHaveLength(1)
})
/** Leaves the work with the id without anything told about it, like an import before its flavor text is written. */
const untell = (id: string) => {
  const state = useGallery.getState()
  state.commit(state.portraits.map(p => {
    if (p.id !== id) {
      return p
    }
    const {creator, description, title, ...untold} = p
    return untold
  }))
}
test('a work without a flavor text has nothing to read, unless one is being written', async () => {
  create()
  untell('goose')
  expect(producer.enqueue('goose')).toBeUndefined()
  await flush()
  expect(narrator.getSnapshot().idle).toBe(true)
  // Written without a title, only the description is read.
  useGallery.getState().update('goose', {pending: true})
  const handle = producer.enqueue('goose')!
  expect(handle).toBeDefined()
  await flush()
  useGallery.getState().update('goose', {
    pending: false,
    description: 'A story without a name',
  })
  await flush()
  expect(spoken).toEqual(['A story without a name.'])
})
test('a flavor text that fails leaves the waiting narration nothing to read, which ends without a word', async () => {
  create()
  untell('goose')
  useGallery.getState().update('goose', {pending: true})
  const handle = producer.enqueue('goose')!
  await flush()
  useGallery.getState().update('goose', {pending: false})
  const outcome = await handle.finished
  expect(outcome.status).toBe('cancelled')
  expect(spoken).toHaveLength(0)
  expect(narrator.getSnapshot().idle).toBe(true)
})
test('editing a spoken portrait cancels its transport without interrupting unrelated narration', async () => {
  create()
  const first = producer.enqueue('goose')!
  const second = narrator.push('Unrelated story')
  await flush()
  useGallery.getState().update('goose', {description: 'Replacement story'})
  await flush()
  const firstOutcome = await first.finished
  expect(firstOutcome.status).toBe('cancelled')
  expect(players[0].disposals).toBe(1)
  expect(narrator.getSnapshot().current?.id).toBe(second.id)
})
test('replacing a story cancels in-flight generation and prevents late output/fallback', async () => {
  const fetched = Promise.withResolvers<Response>()
  fetchSpy = spyOn(globalThis, 'fetch').mockReturnValue(fetched.promise)
  create({ai: true})
  const handle = producer.enqueue('goose')!
  await flush()
  const signal = fetchSpy.mock.calls[0][1]!.signal!
  useGallery.getState().update('goose', {description: 'A replacement story'})
  expect(signal.aborted).toBe(true)
  fetched.resolve(voiceAnswer())
  await flush()
  const handleOutcome = await handle.finished
  expect(handleOutcome.status).toBe('cancelled')
  expect(recordings).toHaveLength(0)
  expect(spoken).toHaveLength(0)
})
test('removing a queued portrait cancels just that request', async () => {
  create()
  const first = producer.enqueue('goose')!
  const removed = producer.enqueue('orange')!
  await flush()
  useGallery.getState().remove('orange')
  await flush()
  const removedOutcome = await removed.finished
  expect(removedOutcome.status).toBe('cancelled')
  expect(narrator.getSnapshot().current?.id).toBe(first.id)
})
test('producer disposal does not stop narration owned by another component', async () => {
  create()
  const independent = narrator.push('Independent')
  const owned = producer.enqueue('goose')!
  await flush()
  producer.dispose()
  const ownedOutcome = await owned.finished
  expect(ownedOutcome.status).toBe('cancelled')
  expect(narrator.getSnapshot().current?.id).toBe(independent.id)
  expect(players[0].disposals).toBe(0)
})
test('repeated requests deduplicate only while alive, including immediate stop/re-enqueue', async () => {
  create()
  const first = producer.enqueue('goose')!
  expect(producer.enqueue('goose')).toBe(first)
  await flush()
  narrator.stop()
  const second = producer.enqueue('goose')!
  expect(second).not.toBe(first)
  await flush()
  expect(narrator.getSnapshot().current?.id).toBe(second.id)
})
test('eager generation populates the same cache without playing or taking a queue slot', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(voiceAnswer())
  create({
    ai: true,
    eager_audio: true,
  })
  producer.ready('goose')
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(narrator.getSnapshot().idle).toBe(true)
  expect(players).toHaveLength(0)
  producer.enqueue('goose')
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(players).toHaveLength(1)
})
test('?request_minimum_time holds back the speech', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(voiceAnswer())
  create({
    ai: true,
    request_minimum_time: 0.1,
  })
  producer.enqueue('goose')
  await Bun.sleep(50)
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(recordings).toHaveLength(0)
  await Bun.sleep(100)
  expect(recordings).toHaveLength(1)
})
test('speech plays with the timing the service told along with it, and untimed without one', async () => {
  const answer = new FormData
  answer.append('audio', new Blob(['OggS'], {type: 'audio/ogg; codecs=opus'}), 'speech.opus')
  answer.append('timing', JSON.stringify({words: [{
    word: 'his',
    start: 0.1,
    end: 0.3,
  }, {
    word: 'unbothered',
    start: 0.4,
    end: 1,
  }]}))
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(answer))
  create({ai: true})
  producer.enqueue('goose')
  await flush()
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  const state = narrationState(narrator.getSnapshot())!
  expect(state.source).toBe('audio')
  expect(state.timing?.words[1]).toMatchObject({
    start: 0.4,
    end: 1,
  })
  expect(recordings[0]).toBeInstanceOf(Blob)
})
