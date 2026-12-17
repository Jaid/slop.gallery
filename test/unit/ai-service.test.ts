import {afterEach, expect, spyOn, test} from 'bun:test'

import hsl from 'okhsl'

import identifyEngine from '../../src/lib/ai/backends/identifyEngine.ts'
import {ServiceBackend, serviceTiming} from '../../src/lib/ai/backends/ServiceBackend.ts'
import {readAiSettings} from '../../src/lib/ai/settings.ts'
import {narratorCharacter, narratorVoice} from '../../src/lib/audio/narratorCharacter.ts'
import FusionRecipe, {itemIngredient, portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import {christmasOrb, spookOrb} from '../../src/orbs/index.ts'

const png = Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACAQMAAABIeJ9nAAAAA1BMVEX/AAAZ4gk3AAAADElEQVQI12NgYGAAAAAEAAEnNCcKAAAAAElFTkSuQmCC')
const webp = await Bun.file(`${import.meta.dir}/fixtures/model-images/2x2.webp`).bytes()
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined
afterEach(() => {
  fetchSpy?.mockRestore()
  fetchSpy = undefined
})
const backend = (base = 'https://slop.test/') => new ServiceBackend(readAiSettings(`?ai_host=${encodeURIComponent(base)}`), base)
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
/** the service’s answer to a caption: an event per field, as the model wrote them */
const captionEvents = (...events: Array<[string, unknown]>) => new Response(events.map(([name, value]) => `event: ${name}\ndata: ${JSON.stringify(value)}\n\n`).join(''), {headers: {'content-type': 'text/event-stream'}})
test('a caption posts the work’s image to the service and takes its fields from the events it answers, telling each as it comes', async () => {
  const caption = {
    title: 'A remarkable misunderstanding',
    description: 'Art survives\nthe test.',
    creator: 'The test curator',
    year: 2026,
    crop: {
      x: 0.6,
      y: 0.2,
      radius: 0.55,
    },
  }
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(captionEvents(...Object.entries(caption), ['later', 'ignored']))
  const image = new Blob([webp], {type: 'image/webp'})
  const partials: Array<unknown> = []
  expect(await backend('https://example.test/slop/').caption(image, {
    signal: signal(),
    onPartial: partial => partials.push(partial),
  })).toEqual(caption)
  expect(partials).toEqual([
    {title: caption.title},
    {
      title: caption.title,
      description: caption.description,
    },
    {
      title: caption.title,
      description: caption.description,
      creator: caption.creator,
    },
    {
      title: caption.title,
      description: caption.description,
      creator: caption.creator,
      year: caption.year,
    },
    caption,
  ])
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  const {url, form} = sent()
  expect(url).toBe('https://example.test/slop/caption')
  expect(form.has('language')).toBe(false)
  const sentImage = form.get('image') as File
  expect(sentImage.type).toBe('image/webp')
  expect(await sentImage.bytes()).toEqual(webp)
})
test('a service can tell the crop first and a bad crop never spoils the text', async () => {
  const image = new Blob([webp], {type: 'image/webp'})
  const crop = {
    x: 0,
    y: 1,
    radius: 0.8,
  }
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(captionEvents(['crop', crop], ['title', 'Honk']))
  const partials: Array<unknown> = []
  expect(await backend().caption(image, {
    signal: signal(),
    onPartial: partial => partials.push(partial),
  })).toEqual({
    crop,
    title: 'Honk',
  })
  expect(partials[0]).toEqual({crop})
  fetchSpy.mockResolvedValueOnce(captionEvents(['crop', crop]))
  await expect(backend().caption(image, {signal: signal()})).rejects.toThrow('without any of its fields')
  for (const bad of [null, [], {
    ...crop,
    x: -0.1,
  }, {
    ...crop,
    y: '1',
  }, {
    ...crop,
    radius: 0,
  }, {
    ...crop,
    radius: 1.01,
  }]) {
    fetchSpy.mockResolvedValueOnce(captionEvents(['title', 'Honk'], ['crop', bad], ['year', 1650]))
    expect(await backend().caption(image, {signal: signal()})).toEqual({
      title: 'Honk',
      year: 1650,
    })
  }
  fetchSpy.mockResolvedValueOnce(new Response('event: crop\ndata: {\n\nevent: title\ndata: "Honk"\n\n', {headers: {'content-type': 'text/event-stream'}}))
  expect(await backend().caption(image, {signal: signal()})).toEqual({title: 'Honk'})
})
test('a caption answered without events or without any field fails, and so does one whose service fails midway, after the fields it already told', async () => {
  const image = new Blob([webp], {type: 'image/webp'})
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({title: 'Untitled'})).mockResolvedValueOnce(captionEvents(['later', 'ignored']))
  await expect(backend().caption(image, {signal: signal()})).rejects.toThrow('without events')
  await expect(backend().caption(image, {signal: signal()})).rejects.toThrow('without any of its fields')
  fetchSpy.mockResolvedValueOnce(captionEvents(['title', 'Honk'], ['error', {message: 'The model died.'}]))
  const partials: Array<unknown> = []
  await expect(backend().caption(image, {
    signal: signal(),
    onPartial: partial => partials.push(partial),
  })).rejects.toThrow('The AI service failed the caption midway: The model died.')
  expect(partials).toEqual([{title: 'Honk'}])
})
test('a caption takes each field the moment its event arrives, before the rest of the answer', async () => {
  const stream = new TransformStream<string, string>
  const writer = stream.writable.getWriter()
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream.readable.pipeThrough(new TextEncoderStream), {headers: {'content-type': 'text/event-stream'}}))
  const titled = Promise.withResolvers<unknown>()
  const captioning = backend().caption(new Blob([webp], {type: 'image/webp'}), {
    signal: signal(),
    onPartial: titled.resolve,
  })
  await writer.write('event: title\ndata: "Honk"\n\n')
  expect(await titled.promise).toEqual({title: 'Honk'})
  await writer.write('event: year\ndata: 1650\n\n')
  await writer.close()
  expect(await captioning).toEqual({
    title: 'Honk',
    year: 1650,
  })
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
      look: spookOrb.contents,
    }),
  ])
  const answered = await backend().merge(recipe, {
    aspect: 1.5,
    signal: signal(),
  })
  expect(answered).toHaveLength(1)
  const [result] = answered
  expect(result.type).toBe('image/png')
  expect(await result.bytes()).toEqual(png)
  const {url, form} = sent()
  expect(url).toBe('https://slop.test/paint')
  const images = form.getAll('image') as Array<File>
  expect(images.map(image => [image.name, image.type])).toEqual([['ingredient-1.png', 'image/png'], ['ingredient-2.webp', 'image/webp']])
  expect(await images[0].bytes()).toEqual(png)
  expect(await images[1].bytes()).toEqual(webp)
  // Nothing of the orb’s look, which only the portal shows.
  expect(form.getAll('instruction')).toEqual(['Make it spooky.', 'Add a moon.'])
  expect(form.get('aspect')).toBe('1.5')
  expect(form.has('map')).toBe(false)
})
const christmasRecipe = new FusionRecipe([
  portraitIngredient({source: new Blob([png], {type: 'image/png'})}),
  itemIngredient(christmasOrb.title, christmasOrb.ingredient(0)),
])
test('neither a different canvas forced on a Christmas fusion nor a blinking canvas inherited without the orb requests a map', () => {
  const forced = new FusionRecipe(christmasRecipe.ingredients, 'wax')
  expect(forced.requestedMap).toBeUndefined()
  expect(forced.text(1)).toBe(christmasOrb.separate.picture)
  const inherited = new FusionRecipe([
    portraitIngredient({
      source: 'one',
      canvasMaterial: 'blinking',
    }),
    portraitIngredient({source: 'two'}),
  ])
  expect(inherited.requestedMap).toBeUndefined()
})
test('a Christmas merge asks the service for the picture and its light map separately and waits for the last image', async () => {
  const form = new FormData
  form.append('image', new Blob([webp], {type: 'image/webp'}), 'picture.webp')
  form.append('image', new Blob([png], {type: 'image/png'}), 'light.png')
  const response = new Response(form)
  const headers = new Headers(response.headers)
  const bytes = await response.bytes()
  const stream = new TransformStream<Uint8Array, Uint8Array>
  const writer = stream.writable.getWriter()
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream.readable, {headers}))
  let answered = false
  const pending = backend().merge(christmasRecipe, {
    aspect: 1,
    signal: signal(),
  }).then(images => {
    answered = true
    return images
  })
  await writer.write(bytes.subarray(0, -png.length))
  expect(answered).toBe(false)
  const {form: request} = sent()
  expect(request.getAll('map')).toEqual(['light'])
  expect(request.getAll('instruction')).toEqual([christmasOrb.separate.picture])
  expect(christmasOrb.separate.picture).toContain('turned off')
  expect(christmasOrb.separate.picture).not.toContain('two images')
  const direct = await christmasRecipe.content()
  expect(direct.text).toBe(christmasOrb.prompt())
  await writer.write(bytes.subarray(-png.length))
  await writer.close()
  const images = await pending
  expect(images.map(image => image.type)).toEqual(['image/webp', 'image/png'])
  expect(await Promise.all(images.map(image => image.bytes()))).toEqual([webp, png])
})
test('a requested map can’t be left out, empty or a text field', async () => {
  fetchSpy = spyOn(globalThis, 'fetch')
  const picture = new Blob([webp], {type: 'image/webp'})
  fetchSpy.mockResolvedValueOnce(new Response(picture))
  await expect(backend().merge(christmasRecipe, {
    aspect: 1,
    signal: signal(),
  })).rejects.toThrow('without its light map')
  for (const invalid of [new Blob([], {type: 'image/png'}), 'not an image']) {
    const form = new FormData
    form.append('image', picture, 'picture.webp')
    form.append('image', invalid)
    fetchSpy.mockResolvedValueOnce(new Response(form))
    await expect(backend().merge(christmasRecipe, {
      aspect: 1,
      signal: signal(),
    })).rejects.toThrow('without an image')
  }
})
test('a Spook merge asks the service for the picture haunted without a ghost, then its ghost map, the same in every environment', async () => {
  const answer = new FormData
  answer.append('image', new Blob([webp], {type: 'image/webp'}), 'picture.webp')
  answer.append('image', new Blob([png], {type: 'image/jpeg'}), 'ghost.jpg')
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(answer)).mockResolvedValueOnce(new Response(answer))
  for (const [index, seed] of [0, 7].entries()) {
    const recipe = new FusionRecipe([
      portraitIngredient({source: new Blob([png], {type: 'image/png'})}),
      itemIngredient(spookOrb.title, spookOrb.ingredient(seed)),
    ])
    const images = await backend().merge(recipe, {
      aspect: 0.8,
      signal: signal(),
    })
    expect(await Promise.all(images.map(image => image.bytes()))).toEqual([webp, png])
    const {form} = sent(index)
    expect(form.getAll('map')).toEqual(['ghost'])
    expect(form.getAll('instruction')).toEqual([spookOrb.separate.picture])
  }
  expect(spookOrb.separate.picture).toContain('frightened')
  expect(spookOrb.separate.picture).not.toContain('two images')
  fetchSpy.mockResolvedValueOnce(new Response(new Blob([webp], {type: 'image/webp'})))
  await expect(backend().merge(new FusionRecipe([
    portraitIngredient({source: new Blob([png], {type: 'image/png'})}),
    itemIngredient(spookOrb.title, spookOrb.ingredient(0)),
  ]), {
    aspect: 0.8,
    signal: signal(),
  })).rejects.toThrow('without its ghost map')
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
  })).rejects.toThrow('The AI service answered paint with 503 Service Unavailable: The image model is busy.')
})
test('an X-ray asks paint for nothing but the map of the work’s image and takes the image the service answers', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(png, {headers: {'content-type': 'image/png'}}))
  const xray = await backend('https://example.test/slop/').xray(new Blob([webp], {type: 'image/webp'}), {
    aspect: 0.75,
    signal: signal(),
  })
  expect(xray.type).toBe('image/png')
  expect(await xray.bytes()).toEqual(png)
  const {url, form} = sent()
  expect(url).toBe('https://example.test/slop/paint')
  // The map takes the image’s own shape, so the work’s goes unsaid.
  expect(Iterator.from(form.keys()).toArray()).toEqual(['image', 'map'])
  // A WebP small enough goes as it is.
  const image = form.get('image') as File
  expect([image.name, image.type]).toEqual(['image.webp', 'image/webp'])
  expect(await image.bytes()).toEqual(webp)
  expect(form.get('map')).toBe('xray')
  // A form takes its first image.
  const answer = new FormData
  answer.append('image', new Blob([webp], {type: 'image/webp'}), 'xray.webp')
  fetchSpy.mockResolvedValueOnce(new Response(answer))
  const first = await backend().xray(new Blob([webp], {type: 'image/webp'}), {
    aspect: 1,
    signal: signal(),
  })
  expect(await first.bytes()).toEqual(webp)
})
test('an X-ray answered without an image fails, and so does a failure, which tells the service’s answer', async () => {
  const image = new Blob([webp], {type: 'image/webp'})
  const empty = new FormData
  empty.append('image', 'later')
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({image: 'later'})).mockResolvedValueOnce(new Response(empty)).mockResolvedValueOnce(new Response(new Blob([], {type: 'image/png'})))
  for (let index = 0; index < 3; index++) {
    await expect(backend().xray(image, {
      aspect: 1,
      signal: signal(),
    })).rejects.toThrow('The AI service answered the X-ray without an image.')
  }
  fetchSpy.mockResolvedValueOnce(Response.json({error: {message: 'Send map=light or map=xray once or leave it out.'}}, {status: 400}))
  await expect(backend().xray(image, {
    aspect: 1,
    signal: signal(),
  })).rejects.toThrow('The AI service answered paint with 400')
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
test('the service gets the language code for the caption and a suffix on the narrator’s character for speech', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(captionEvents(['title', 'Hanhi'])).mockResolvedValueOnce(spoken())
  const settings = readAiSettings('?ai_host=slop.test&language=fi')
  const service = new ServiceBackend(settings, settings.ai_host!)
  await service.caption(new Blob([webp], {type: 'image/webp'}), {signal: signal()})
  expect(sent().form.get('language')).toBe('fi')
  await service.speak('Hanhi.', {
    language: settings.language,
    signal: signal(),
  })
  expect(Object.fromEntries(sent(1).form)).toEqual({
    text: 'Hanhi.',
    voice: narratorVoice(environmentSeed),
    character: `${narratorCharacter(environmentSeed)}, Finnish speaking`,
  })
})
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
  expect(url).toBe('https://slop.test/voice')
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
  const settings = readAiSettings('?ai_host=slop.test&narrator_voice=Puck&narrator_character=calm')
  const service = new ServiceBackend(settings, settings.ai_host!)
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
test('a host is a Slop Gallery service where its base URL answers JSON naming the engine, and a server of OpenRouter’s API for anything else', async () => {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({engine: 'slop-gallery-service'}))
  expect(await identifyEngine('https://example.test/slop/')).toBe('service')
  const [url, init] = fetchSpy.mock.calls[0]
  expect(url).toBe('https://example.test/slop/')
  // a simple request in CORS terms: a GET whose only header is safelisted
  expect(init?.method ?? 'GET').toBe('GET')
  const headers = new Headers(init?.headers)
  expect(headers.keys().toArray()).toEqual(['accept'])
  expect(headers.get('accept')).toBe('application/json')
  const answers = [
    Response.json({engine: 'slop-gallery-service'}, {status: 404}),
    Response.json({engine: 'other'}),
    Response.json(null),
    new Response('Only OpenRouter’s API under /api/ goes through here.', {status: 404}),
    new Response('<!doctype html><title>OpenRouter</title>', {headers: {'content-type': 'text/html'}}),
  ]
  for (const answer of answers) {
    fetchSpy.mockResolvedValueOnce(answer)
    expect(await identifyEngine('https://openrouter.test/')).toBe('openrouter')
  }
  // like a root without CORS, or a host that can’t be reached
  fetchSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  expect(await identifyEngine('https://openrouter.test/')).toBe('openrouter')
})
