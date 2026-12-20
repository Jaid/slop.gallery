import type {GallerySetup, InitScript} from './headlessGallery.ts'
import type {AudioTrack, FrameSink} from 'media-encoding/film'
import type {Page} from 'puppeteer-core'

import {installVirtualAudio, installVirtualClock, waitForLoadingItems} from 'capture-session/script'

import {readAudioOverride} from '#src/lib/audio/audioParameter.ts'

/** samples per second the film’s sound renders at, like the live game’s and Opus’ own */
const sampleRate = 48_000

/** A fresh clock and offline audio mix for each take, independent of how long the renderer takes per frame. */
export class GalleryTake {
  readonly initScripts: Array<InitScript>
  readonly #audible: boolean

  constructor(setup: GallerySetup, readonly fps: number, readonly frameCount: number, animationSeconds = 0) {
    this.#audible = readAudioOverride(`http://localhost/?${setup.search}`) === true
    this.initScripts = [[installVirtualClock, animationSeconds]]
    if (this.#audible) {
      this.initScripts.push([installVirtualAudio, {
        // The first recorded frame is one step after the clock starts.
        duration: (frameCount + 1) / fps,
        sampleRate,
      }])
    }
  }

  /** Advance the view, sound and clock once per frame. Return how many more frames should settle at that instant. */
  async record(page: Page, sink: FrameSink, step: (index: number) => Promise<number>, write = sink.write) {
    const {fps, frameCount} = this
    const leadIn = 1 / fps
    // With --scale the canvas renders more pixels than the film has; the sink downsamples them.
    const source = await page.evaluate(async () => {
      const frame = await globalThis.slopGallery!.capturePixels!()
      return {
        width: frame.width,
        height: frame.height,
      }
    })
    sink.setSource(source)
    const frameBytes = source.width * source.height * 4
    // stereo at 32 bits, with a second to spare
    const audioBytes = Math.ceil((leadIn + frameCount / fps + 1) * sampleRate) * 2 * 4
    let received = 0
    let audio: AudioTrack | undefined
    // Frames travel as raw RGBA request bodies, and the sound as raw samples; base64 through the DevTools protocol would cost more than rendering.
    await using frameServer = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      maxRequestBodySize: Math.max(frameBytes, this.#audible ? audioBytes : 0),
      async fetch(request) {
        const headers = {'Access-Control-Allow-Origin': '*'}
        const {pathname, searchParams} = new URL(request.url)
        if (pathname === '/audio') {
          const bytes = await request.arrayBuffer()
          audio = {
            channels: Number(searchParams.get('channels')),
            sampleRate: Number(searchParams.get('rate')),
            samples: new Float32Array(bytes),
          }
          return new Response(null, {
            status: 204,
            headers,
          })
        }
        const pixels = await request.bytes()
        if (pixels.byteLength !== frameBytes) {
          return new Response(`Expected ${frameBytes} bytes, got ${pixels.byteLength}.`, {
            status: 400,
            headers,
          })
        }
        if (received === 0 && !pixels.some((value, index) => index % 4 !== 3 && value > 8)) {
          return new Response('The first frame is completely black.', {
            status: 422,
            headers,
          })
        }
        await write(pixels)
        received++
        return new Response(null, {
          status: 204,
          headers,
        })
      },
    })
    const frameUrl = `http://127.0.0.1:${frameServer.port}/`
    await page.evaluate(() => {
      globalThis.virtualClock!.start()
      // Fiber measures its first frozen delta from the last wall-clock frame; this aligns it without recording.
      globalThis.virtualClock!.step(0)
    })
    const still = () => page.evaluate(() => globalThis.virtualClock!.step(0))
    const startedAt = performance.now()
    for (let index = 0; index < frameCount; index++) {
      const settle = await step(index)
      // Stream in everything that just came into view without advancing time.
      await waitForLoadingItems(page, {between: still})
      if (settle) {
        await page.evaluate((count: number) => {
          for (let frame = 0; frame < count; frame++) {
            globalThis.virtualClock!.step(0)
          }
        }, settle)
        await waitForLoadingItems(page, {between: still})
      }
      await page.evaluate(async (url: string) => {
        const {pixels} = await globalThis.slopGallery!.capturePixels!()
        const response = await fetch(url, {
          method: 'POST',
          body: pixels,
        })
        if (!response.ok) {
          throw new Error(await response.text())
        }
      }, frameUrl)
      const rendered = index + 1
      if (rendered % Math.round(fps) !== 0 && rendered !== frameCount) {
        continue
      }
      const rate = rendered / ((performance.now() - startedAt) / 1000)
      console.error(`Rendered ${(rendered / fps).toFixed(1)}/${(frameCount / fps).toFixed(1)} s (frame ${rendered}/${frameCount}, ${rate.toFixed(1)} frames per second)`)
    }
    if (this.#audible) {
      // The sound before the first frame’s moment is left out.
      const recorded = await page.evaluate(async (input: {
        leadIn: number
        url: string
      }) => {
        const recording = await globalThis.virtualAudio!.finish()
        if (!recording) {
          return false
        }
        const {channels, samples} = recording
        const response = await fetch(`${input.url}audio?channels=${channels}&rate=${recording.sampleRate}`, {
          method: 'POST',
          body: samples.subarray(Math.round(input.leadIn * recording.sampleRate) * channels),
        })
        if (!response.ok) {
          throw new Error(await response.text())
        }
        return true
      }, {
        leadIn,
        url: frameUrl,
      })
      if (!recorded) {
        console.warn('Warning: the page never made an audio context, so the film has no sound.')
      }
    }
    return audio
  }
}
