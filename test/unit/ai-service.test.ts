import {afterEach, expect, spyOn, test} from 'bun:test'

import hsl from 'okhsl'

import {ServiceBackend, serviceTiming} from '../../src/lib/ai/backends/ServiceBackend.ts'
import {readAiSettings} from '../../src/lib/ai/settings.ts'
import {narratorCharacter, narratorVoice} from '../../src/lib/audio/narratorCharacter.ts'
import FusionRecipe, {itemIngredient, portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'

const png = Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACAQMAAABIeJ9nAAAAA1BMVEX/AAAZ4gk3AAAADElEQVQI12NgYGAAAAAEAAEnNCcKAAAAAElFTkSuQmCC')
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x1A, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4C])
const bitmap = globalThis.createImageBitmap
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined
afterEach(() => {
  fetchSpy?.mockRestore()
  fetchSpy = undefined
  globalThis.createImageBitmap = bitmap
})
const backend = (endpoint = 'https://slop.test/') => new ServiceBackend(readAiSettings(`?service_endpoint=${encodeURIComponent(endpoint)}`), endpoint)
const signal = () => AbortSignal.timeout(5000)
/** the URL and the form of the request the service got */
const sent = (index = 0) => {
  const [url, init] = fetchSpy!.mock.calls[index]
  expect(init?.method).toBe('POST')
  return {
    url,
    form: init!.body as FormData,
  }
}
test('a caption posts the work’s image to the service and takes its JSON, as told', async () => {
  globalThis.createImageBitmap = async () => ({
    width: 64,
    height: 64,
    close() {},
  })
  const caption = {
    title: 'A remarkable misunderstanding',
    creator: 'The test curator',
    description: 'Art survives the test.',
    year: 2026,
  }
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(caption))
  const image = new Blob([webp], {type: 'image/webp'})
  expect(await backend('https://example.test/slop/').caption(image, {signal: signal()})).toEqual(caption)
  const {url, form} = sent()
  expect(url).toBe('https://example.test/slop/api/caption')
  const sentImage = form.get('image') as File
  expect(sentImage.type).toBe('image/webp')
  expect(await sentImage.bytes()).toEqual(webp)
})
test('a caption that is no object fails', async () => {
  globalThis.createImageBitmap = async () => ({
    width: 64,
    height: 64,
    close() {},
  })
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(['Untitled']))
  await expect(backend().caption(new Blob([webp], {type: 'image/webp'}), {signal: signal()})).rejects.toThrow('without an object')
})
test('a merge posts every contributed image in the order of its ingredient, the hung portrait’s first, every instruction and the hung portrait’s shape, and takes the image the service answers', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(png, {headers: {'content-type': 'image/png'}}))
  const recipe = new FusionRecipe([
    portraitIngredient({
      title: 'hanging',
      source: new Blob([png], {type: 'image/png'}),
    }),
    itemIngredient('the apple', {contributions: [
      {
        kind: 'image',
        image: Promise.resolve(new Blob([webp], {type: 'image/webp'})),
      },
    ]}),
    itemIngredient('Test Orb', {
      contributions: [
        {
          kind: 'instruction',
          instruction: 'Make it spooky.',
        },
        {
          kind: 'instruction',
          instruction: 'Add a moon.',
        },
      ],
      glow: hsl.integer(295, 100, 50.6),
      look: '/orbs/test.jxl',
    }),
  ])
  const result = await backend().merge(recipe, {
    aspect: 1.5,
    signal: signal(),
  })
  expect(result.type).toBe('image/png')
  expect(await result.bytes()).toEqual(png)
  const {url, form} = sent()
  expect(url).toBe('https://slop.test/api/merge')
  const images = form.getAll('image') as Array<File>
  expect(images.map(image => [image.name, image.type])).toEqual([['ingredient-1.png', 'image/png'], ['ingredient-2.webp', 'image/webp']])
  expect(await images[0].bytes()).toEqual(png)
  expect(await images[1].bytes()).toEqual(webp)
  // Nothing of the orb’s look, which only the portal shows.
  expect(form.getAll('instruction')).toEqual(['Make it spooky.', 'Add a moon.'])
  expect(form.get('aspect')).toBe('1.5')
})
test('a merge answered without an image fails, and so does a failure, which tells the service’s answer', async () => {
  const recipe = new FusionRecipe([
    portraitIngredient({source: new Blob([png], {type: 'image/png'})}),
    itemIngredient('Test Orb', {contributions: [
      {
        kind: 'instruction',
        instruction: 'Make it spooky.',
      },
    ]}),
  ])
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({image: 'later'}))
  await expect(backend().merge(recipe, {
    aspect: 1,
    signal: signal(),
  })).rejects.toThrow('without an image')
  fetchSpy.mockResolvedValueOnce(new Response('The image model is busy.', {
    status: 503,
    statusText: 'Service Unavailable',
  }))
  await expect(backend().merge(recipe, {
    aspect: 1,
    signal: signal(),
  })).rejects.toThrow('The AI service answered merge with 503 Service Unavailable: The image model is busy.')
})
/** the service’s answer to speech: a form of the audio and, if given, the timing as JSON */
const spoken = (timing?: string) => {
  const form = new FormData
  form.append('audio', new Blob(['RIFF'], {type: 'audio/wav'}), 'speech.wav')
  if (timing !== undefined) {
    form.append('timing', timing)
  }
  return new Response(form)
}
test('speech posts the text with the narrator’s voice and character and takes the audio with its words’ times, mapped onto the text', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(spoken(JSON.stringify({words: [
    {
      word: 'hello',
      start: 0.1,
      end: 0.4,
    },
    {
      word: 'world',
      start: 0.5,
      end: 0.9,
    },
  ]})))
  const speech = await backend().speak('Hello, world!', {signal: signal()})
  const {url, form} = sent()
  expect(url).toBe('https://slop.test/api/speak')
  expect(Object.fromEntries(form)).toEqual({
    text: 'Hello, world!',
    voice: narratorVoice(environmentSeed),
    character: narratorCharacter(environmentSeed),
  })
  // Bun’s form parser reads the type off the file name, so the browser’s audio/wav comes out as audio/x-wav here.
  expect(speech.audio.type).toMatch(/^audio\/(?:x-)?wav$/u)
  expect(await speech.audio.text()).toBe('RIFF')
  expect(speech.timing?.words).toEqual([
    {
      from: 0,
      to: 6,
      start: 0.1,
      end: 0.4,
    },
    {
      from: 7,
      to: 13,
      start: 0.5,
      end: 0.9,
    },
  ])
})
test('speech sends the page’s own narrator voice and character', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(spoken())
  const settings = readAiSettings('?service_endpoint=slop.test&narrator_voice=Puck&narrator_character=calm')
  const service = new ServiceBackend(settings, settings.service_endpoint!)
  await service.speak('Hello.', {signal: signal()})
  expect(sent().form.get('voice')).toBe('Puck')
  expect(sent().form.get('character')).toBe('calm')
})
test('speech without a timing, or with one that can’t be read, plays all the same, untimed', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(new Blob(['ID3'], {type: 'audio/mpeg'}))).mockResolvedValueOnce(spoken()).mockResolvedValueOnce(spoken('{"words": [{"word": "hello"}]}'))
  const bare = await backend().speak('Hello.', {signal: signal()})
  expect(bare.audio.type).toBe('audio/mpeg')
  expect(bare.timing).toBeUndefined()
  for (let index = 0; index < 2; index++) {
    const untimed = await backend().speak('Hello.', {signal: signal()})
    expect(untimed.timing).toBeUndefined()
  }
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    fetchSpy.mockResolvedValueOnce(spoken('{"words": ['))
    const broken = await backend().speak('Hello.', {signal: signal()})
    expect(broken.audio.type).toStartWith('audio/')
    expect(broken.timing).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
  } finally {
    warn.mockRestore()
  }
})
test('speech answered without audio fails', async () => {
  const form = new FormData
  form.append('audio', 'RIFF')
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(form)).mockResolvedValueOnce(Response.json({audio: 'later'}))
  await expect(backend().speak('Hello.', {signal: signal()})).rejects.toThrow('without audio')
  await expect(backend().speak('Hello.', {signal: signal()})).rejects.toThrow('without audio')
})
test('a timing of one span per character of the text takes precedence over its words', () => {
  const text = 'Hi, you'
  const characters = [[0, 0.1], [0.1, 0.2], null, null, [0.5, 0.6], [0.6, 0.7], [0.7, 0.8]]
  const timing = serviceTiming(text, {
    characters,
    words: [
      {
        word: 'hi',
        start: 3,
        end: 4,
      },
    ],
  })
  expect(timing?.characters).toEqual(characters as Array<[number, number] | null>)
  expect(timing?.words.map(({start, end}) => [start, end])).toEqual([[0, 0.2], [0.5, 0.8]])
  // Spans that don’t match the text one by one fall back to the words.
  expect(serviceTiming(text, {
    characters: characters.slice(1),
    words: [
      {
        word: 'hi',
        start: 3,
        end: 4,
      },
    ],
  })?.words[0]).toMatchObject({
    start: 3,
    end: 4,
  })
  for (const told of [undefined, null, 'soon', [], {words: []}, {characters: ['a']}]) {
    expect(serviceTiming(text, told)).toBeUndefined()
  }
})
test('the service is reachable without a key, and no request needs an alignment', async () => {
  const service = backend()
  expect(service.connected).toBe(true)
  expect(service.host).toBe('slop.test')
  expect(await service.align()).toBeUndefined()
})
