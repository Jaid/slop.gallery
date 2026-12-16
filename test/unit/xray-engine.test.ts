import type {XrayPainter} from '../../src/lib/xray/index.ts'
import type {WireframeMask} from 'wireframe-mask'

import {describe, expect, spyOn, test} from 'bun:test'

import {Texture} from 'three/webgpu'

import {artworkWireframe} from '../../src/lib/artworkWireframes.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import {AiXrayEngine, createXrayEngine, LocalXrayEngine, readXrayEngine} from '../../src/lib/xray/index.ts'
import {radiographMask, radiographSize} from '../../src/lib/xray/radiograph.ts'

/** The texture of a work of `width` × `height` pixels, a ramp the wireframe pool draws at its own size. */
const artworkOf = (width = 48, height = 32) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index++) {
    const lit = index % width * 5 % 256
    data.set([lit, lit, lit, 255], index * 4)
  }
  return new Texture({
    data,
    width,
    height,
  }) as unknown as Texture<HTMLCanvasElement>
}
/** A painter whose every painting waits until the test answers it, recording what it was asked for. */
const painterOf = (usingAi = true) => {
  const asked: Array<{
    aspect: number
    source: Blob | string
  }> = []
  const answers: Array<PromiseWithResolvers<Blob>> = []
  const painter: XrayPainter = {
    usingAi,
    xray: (source, aspect) => {
      asked.push({
        source,
        aspect,
      })
      const answer = Promise.withResolvers<Blob>()
      answers.push(answer)
      return answer.promise
    },
  }
  return {
    painter,
    asked,
    answers,
  }
}
/** a radiograph whose every pixel reads as `brightness` */
const radiographOf = (brightness: number) => new Blob([Uint8Array.of(brightness)], {type: 'image/webp'})
/** Reads a radiograph into a mask of the size asked for, lit all over by its first byte, as the worker reads a real one. */
const read = async (image: Blob, {width, height}: {
  height: number
  width: number
}): Promise<WireframeMask> => {
  const [brightness] = await image.bytes()
  const data = new Uint8Array(width * height)
  data.fill(brightness)
  return {
    data,
    width,
    height,
  }
}
describe('X-ray engines', () => {
  test('?xray_engine picks the local engine by default and for anything unknown, the AI only when asked', () => {
    expect(readXrayEngine('https://slop.test/')).toBe('local')
    expect(readXrayEngine('?xray_engine=ai')).toBe('ai')
    expect(readXrayEngine('?xray_engine=local')).toBe('local')
    expect(readXrayEngine('?xray_engine=gpu')).toBe('local')
    expect(readXrayEngine('?xray_engine')).toBe('local')
    expect(createXrayEngine('local')).toBeInstanceOf(LocalXrayEngine)
    expect(createXrayEngine('local').look).toBe('wireframe')
    expect(createXrayEngine('ai')).toBeInstanceOf(AiXrayEngine)
    expect(createXrayEngine('ai').look).toBe('radiograph')
    // Telemetry and the capture scripts know it like every parameter of the page.
    expect(readQueryOverrides('http://localhost/?xray_engine=ai')).toEqual({xray_engine: 'ai'})
    expect(readQueryOverrides('http://localhost/?xray_engine=local')).toBeUndefined()
  })
  test('the local engine draws the work’s wireframe with the options asked for, the same everything else drawing it gets', async () => {
    const artwork = artworkOf()
    const engine = new LocalXrayEngine
    const options = {spacing: 12}
    const mask = await engine.xray({
      artwork,
      source: 'https://slop.test/never-loaded.jxl',
    }, {wireframe: options})
    expect(mask.width).toBe(48)
    expect(mask).toBe(await artworkWireframe(artwork, {options}))
    // It hands no painter anything.
    expect(() => engine.attach(painterOf().painter)()).not.toThrow()
  })
  test('the AI engine has every work painted once in the shape of its image, whoever asks and whichever texture shows it', async () => {
    const {answers, asked, painter} = painterOf()
    const engine = new AiXrayEngine(read)
    const detach = engine.attach(painter)
    const source = 'https://slop.test/wide.jxl'
    const first = engine.xray({
      artwork: artworkOf(1600, 900),
      source,
    })
    const again = engine.xray({
      artwork: artworkOf(1600, 900),
      source,
    }, {wireframe: {spacing: 3}})
    expect(asked).toHaveLength(1)
    expect(asked[0].source).toBe(source)
    expect(asked[0].aspect).toBeCloseTo(16 / 9)
    answers[0].resolve(radiographOf(200))
    const mask = await first
    expect(await again).toBe(mask)
    expect([mask.width, mask.height]).toEqual([1024, 576])
    expect(mask.data[0]).toBe(200)
    // A work whose image is a file has a painting of its own, as long as the file lives.
    const file = new Blob(['work'])
    const own = engine.xray({
      artwork: artworkOf(900, 1600),
      source: file,
    })
    expect(asked.map(each => each.source)).toEqual([source, file])
    answers[1].resolve(radiographOf(90))
    expect(await own).toMatchObject({
      width: 576,
      height: 1024,
    })
    expect(await engine.xray({
      artwork: artworkOf(900, 1600),
      source: file,
    })).toBe(await own)
    expect(asked).toHaveLength(2)
    detach()
    expect(engine.available).toBe(false)
    // The painting outlives the director that painted it.
    expect(await engine.xray({
      artwork: artworkOf(1600, 900),
      source,
    })).toBe(mask)
  })
  test('the AI engine keeps painting for whoever asks next once one stops waiting, and forgets a painting that failed', async () => {
    const {answers, asked, painter} = painterOf()
    const engine = new AiXrayEngine(read)
    engine.attach(painter)
    const artwork = artworkOf()
    const controller = new AbortController
    const leaving = engine.xray({
      artwork,
      source: 'kept',
    }, {signal: controller.signal})
    controller.abort(new Error('moved on'))
    await expect(leaving).rejects.toThrow('moved on')
    answers[0].resolve(radiographOf(255))
    const kept = await engine.xray({
      artwork,
      source: 'kept',
    })
    expect(kept.data[0]).toBe(255)
    expect(asked).toHaveLength(1)
    await expect(engine.xray({
      artwork,
      source: 'kept',
    }, {signal: AbortSignal.abort(new Error('never mind'))})).rejects.toThrow('never mind')
    const failing = engine.xray({
      artwork,
      source: 'failing',
    })
    answers[1].reject(new Error('The models are busy.'))
    await expect(failing).rejects.toThrow('The models are busy.')
    const retried = engine.xray({
      artwork,
      source: 'failing',
    })
    expect(asked.map(each => each.source)).toEqual(['kept', 'failing', 'failing'])
    answers[2].resolve(radiographOf(7))
    const painted = await retried
    expect(painted.data[0]).toBe(7)
  })
  test('the AI engine paints a work ahead once for whoever asks next, only with AI, forgetting a painting ahead that failed', async () => {
    const {answers, asked, painter} = painterOf()
    const engine = new AiXrayEngine(read)
    const file = new Blob(['result'])
    // Without AI, nothing is painted ahead, and nothing fails either.
    engine.foresee(file, 0.8, 1)
    expect(asked).toEqual([])
    engine.attach(painter)
    engine.foresee(file, 0.8, 1)
    engine.foresee(file, 0.8, 1)
    expect(asked).toHaveLength(1)
    expect(asked[0].aspect).toBeCloseTo(0.8)
    // Whoever asks next gets the painting ahead, in the shape it was foreseen in.
    const shown = engine.xray({
      artwork: artworkOf(800, 1000),
      source: file,
    })
    expect(asked).toHaveLength(1)
    answers[0].resolve(radiographOf(64))
    expect(await shown).toMatchObject({
      width: 819,
      height: 1024,
    })
    // A painting ahead that fails is forgotten, so whoever asks next has the work painted anew.
    const failing = 'https://slop.test/failing.jxl'
    engine.foresee(failing, 1, 1)
    answers[1].reject(new Error('The models are busy.'))
    await Bun.sleep(0)
    const retried = engine.xray({
      artwork: artworkOf(),
      source: failing,
    })
    expect(asked.map(each => each.source)).toEqual([file, failing, failing])
    answers[2].resolve(radiographOf(9))
    const repainted = await retried
    expect(repainted.data[0]).toBe(9)
    // The local engine’s wireframe takes no while, so it draws nothing ahead.
    const local = new LocalXrayEngine
    expect(() => local.foresee(file, 0.8, 1)).not.toThrow()
  })
  test('without AI, the AI engine paints nothing and its node stays dark without a word; with it, a failure is told', async () => {
    using warn = spyOn(console, 'warn').mockImplementation(() => {})
    const engine = new AiXrayEngine(read)
    const work = {
      artwork: artworkOf(),
      source: 'unpainted',
    }
    await expect(engine.xray(work)).rejects.toThrow('Without AI')
    const unattached = engine.node(work)
    expect(await unattached.ready).toBe(false)
    const offline = engine.attach(painterOf(false).painter)
    expect(engine.available).toBe(false)
    const off = engine.node(work)
    expect(await off.ready).toBe(false)
    expect(warn).not.toHaveBeenCalled()
    const {answers, painter} = painterOf()
    engine.attach(painter)
    // Letting go of a director replaced already leaves the new one.
    offline()
    expect(engine.available).toBe(true)
    const failing = engine.node(work)
    answers[0].reject(new Error('The models are busy.'))
    expect(await failing.ready).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    const shown = engine.node(work)
    answers[1].resolve(radiographOf(128))
    expect(await shown.ready).toBe(true)
    // As fine as the radiograph itself, however small the work’s image.
    expect(shown.node.value.image).toMatchObject({
      width: 1024,
      height: 683,
    })
    for (const node of [unattached, off, failing, shown]) {
      node.dispose()
    }
  })
  test('a preparation’s X-ray is made the engine’s way as far as that costs nothing: the AI engine reads the work’s own image as its radiograph, painting nothing', async () => {
    const {asked, painter} = painterOf()
    const engine = new AiXrayEngine(read)
    engine.attach(painter)
    const prepared = engine.prepare({
      artwork: artworkOf(4, 5),
      source: radiographOf(128),
    })
    expect(await prepared.ready).toBe(true)
    expect(prepared.node.value.image).toMatchObject({
      width: 819,
      height: 1024,
    })
    expect(asked).toEqual([])
    // An image the worker can’t read leaves it dark, as it does a work’s X-ray that failed.
    const undecodable = new AiXrayEngine(() => Promise.reject(new Error('The radiograph worker could not decode it.')))
    undecodable.attach(painter)
    const unreadable = undecodable.prepare({
      artwork: artworkOf(4, 5),
      source: radiographOf(0),
    })
    expect(await unreadable.ready).toBe(false)
    expect(asked).toEqual([])
    // The local engine’s wireframe costs nothing, so a preparation’s is a real one.
    const localEngine = new LocalXrayEngine
    const local = localEngine.prepare({
      artwork: artworkOf(),
      source: 'https://slop.test/never-loaded.jxl',
    })
    expect(await local.ready).toBe(true)
    for (const node of [prepared, unreadable, local]) {
      node.dispose()
    }
  })
  test('a radiograph shows as bright as its pixels laid over black, in the work’s shape at 1024 px along its longer side', () => {
    expect(radiographSize(1600, 900)).toEqual({
      width: 1024,
      height: 576,
    })
    expect(radiographSize(1086, 1448)).toEqual({
      width: 768,
      height: 1024,
    })
    expect(radiographSize(3, 4000)).toEqual({
      width: 1,
      height: 1024,
    })
    const mask = radiographMask({
      data: Uint8ClampedArray.of(255, 255, 255, 255, 255, 0, 0, 255, 0, 0, 255, 255, 255, 255, 255, 0, 128, 128, 128, 128, 0, 0, 0, 255),
      width: 3,
      height: 2,
    })
    expect(mask.width).toBe(3)
    expect(mask.height).toBe(2)
    expect([...mask.data]).toEqual([255, 54, 18, 0, 64, 0])
  })
})
