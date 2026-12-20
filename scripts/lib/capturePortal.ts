import type {PortalInput} from './PortalRenderer.ts'
import type PortalRenderer from './PortalRenderer.ts'
import type {AudioTrack, CodecOptions, FrameSinkOptions} from 'media-encoding/film'
import type {JSHandle} from 'puppeteer-core'

import {dirname, join, resolve} from 'forward-slash-path'
import fs from 'fs-extra'
import {lossyJxlOptions} from 'media-encoding'
import {filmSettings, FrameSink, validateFrameSize} from 'media-encoding/film'
import puppeteer from 'puppeteer-core'

import {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import {cinematicMaxTextureSize} from '#src/lib/rendering/graphicsMode.ts'

import {repositoryRoot, timestamp} from './headlessGallery.ts'

export const portalSize = 2160
const defaultScale = 2
export const portalHelp = (effect: string) => `  --portal-opacity <0–1>         opacity of the portal and its halo, 0 for the ${effect} alone. Default: 1
  --strength <number>            ${effect} strength, 0 for no ${effect}. Default: 1
  --scale <number>               internal pixels per output pixel along each axis, 1 for native resolution. Default: ${defaultScale}
  --size <pixels>                output side length (2–8192), an even number ≥ 32 for AV1. Default: ${portalSize}`
export const portalOptions = {
  lifetime: {type: 'string'},
  'portal-opacity': {type: 'string'},
  scale: {type: 'string'},
  size: {type: 'string'},
  strength: {type: 'string'},
  'output-file': {type: 'string'},
  help: {
    type: 'boolean',
    short: 'h',
  },
} as const

export type PortalOptions = {
  /** fraction elapsed for a still, duration multiplier for a film, or seconds with an s suffix */
  lifetime?: number | string
  'output-file'?: string
  /** opacity of the portal and its halo, from 0 to 1 */
  'portal-opacity'?: number | string
  /** internal resolution multiplier along each axis, independent of output size */
  scale?: number | string
  size?: number | string
  /** brightness of the effect, independent of the portal */
  strength?: number | string
}

export type PortalFilmOptions = PortalOptions & CodecOptions & {fps?: number | string}

export type FusionOptions = PortalOptions & {ingredients?: number | string}
export type FusionFilmOptions = FusionOptions & PortalFilmOptions & {audio?: boolean | number | string}
export const fusionOptions = {
  ...portalOptions,
  ingredients: {type: 'string'},
} as const

type Effect = {inhalation: string} | {ring: string} | {trail: string}

export function ingredientCount(options: FusionOptions) {
  const ingredients = Number(options.ingredients ?? 2)
  if (![2, 3, 4].includes(ingredients)) {
    throw new Error('--ingredients must be 2, 3 or 4.')
  }
  return ingredients
}

export function inRange(name: string, value: number | string, min: number, max = Infinity) {
  const number = Number(value)
  if (!String(value).trim() || !Number.isFinite(number) || number < min || number > max) {
    throw new Error(`--${name} must be a number ${max === Infinity ? `of at least ${min}` : `from ${min} to ${max}`}.`)
  }
  return number
}

/** A lifetime without a unit is relative to the chosen design. */
export function portalSeconds(lifetime: number | string, natural: number) {
  const time = String(lifetime).trim()
  const seconds = time.endsWith('s')
  const value = seconds ? time.slice(0, -1) : time
  return value ? Number(value) * (seconds ? 1 : natural) : Number.NaN
}

export function portalAppearance({'portal-opacity': opacity = 1, scale = defaultScale, size: pixels = portalSize, strength = 1}: PortalOptions) {
  const size = inRange('size', pixels, 2, 8192)
  if (!Number.isInteger(size)) {
    throw new TypeError('--size must be a whole number of pixels.')
  }
  // Three floors each dimension of the scaled pass. Reject empty or oversized targets before opening Chrome.
  const factor = Number(scale)
  const side = Math.floor(size * factor)
  if (!Number.isFinite(side) || side < 1 || side > cinematicMaxTextureSize) {
    throw new RangeError(`--scale must give an internal side length of 1–${cinematicMaxTextureSize} pixels at an output size of ${size}, got “${scale}”.`)
  }
  return {
    size,
    scale: factor,
    portalOpacity: inRange('portal-opacity', opacity, 0, 1),
    strength: inRange('strength', strength, 0),
    palette: portalPalette,
  }
}

export function snapshotAge(lifetime: number | string = 0.5, natural: number) {
  const age = portalSeconds(lifetime, natural)
  if (!Number.isFinite(age) || age < 0 || age > natural) {
    throw new Error(`--lifetime must be a fraction from 0 to 1 or an age from 0s to ${natural}s.`)
  }
  return age
}

export function portalFilm(options: PortalFilmOptions, appearance: Effect & {size: number}, natural: number) {
  const {size} = appearance
  const output = outputFile(appearance, 'animated.jxl', options['output-file'])
  const settings = filmSettings(output, options)
  const {format, fps} = settings
  const life = portalSeconds(options.lifetime ?? 1, natural)
  if (!Number.isFinite(life) || life <= 0) {
    throw new Error('--lifetime must be a positive multiplier or a time like 1.5s.')
  }
  const frameCount = Math.round(life * fps)
  if (!Number.isSafeInteger(frameCount) || frameCount < 2) {
    throw new Error('--lifetime and --fps must give at least two frames.')
  }
  validateFrameSize(format, size, size, '--size')
  return {
    life,
    format,
    encoding: {
      ...settings,
      transparent: true,
      frameCount,
      height: size,
      width: size,
    },
  }
}
/** Stretch the whole gesture and its score to the same whole number of frames. */
export function fusionFilm<Appearance extends Effect & {size: number}>(options: FusionFilmOptions, {appearance, natural}: {
  appearance: Appearance
  natural: number
}) {
  const {format, encoding} = portalFilm(options, appearance, natural)
  return {
    frame: {
      ...appearance,
      age: 0,
      life: encoding.frameCount / encoding.fps,
    },
    volume: scoreVolume(options.audio),
    format,
    encoding,
  }
}

export async function snapPortal(frame: PortalInput, file?: string) {
  const output = outputFile(frame, 'jxl', file)
  if (!output.toLowerCase().endsWith('.jxl')) {
    throw new Error('--output-file must name a .jxl file.')
  }
  const png = Uint8Array.fromBase64(await withPortalRenderer(frame, renderer => renderer.evaluate(instance => instance.snapshot())))
  await fs.ensureDir(dirname(output))
  await Bun.$`cjxl - ${lossyJxlOptions(0, 6)} ${output} < ${png}`.quiet()
  return {
    output,
    width: frame.size,
    height: frame.size,
  }
}

export async function filmPortal({frame, encoding}: {
  encoding: FrameSinkOptions
  frame: PortalInput
}, audio?: ((renderer: JSHandle<PortalRenderer>) => Promise<AudioTrack>) | AudioTrack) {
  const {fps, frameCount} = encoding
  await using sink = new FrameSink(encoding)
  const recording = await withPortalRenderer(frame, async renderer => {
    for (let index = 0; index < frameCount; index++) {
      await renderer.evaluate((instance, age) => instance.send(age), index / fps)
    }
    return typeof audio === 'function' ? audio(renderer) : audio
  }, sink.write)
  return await sink.finish(recording)
}

/** One private page and one WebGPU device for the entire take. Films send straight RGBA over HTTP instead of base64 through DevTools. */
export async function withPortalRenderer<Result>(input: PortalInput, capture: (handle: JSHandle<PortalRenderer>) => Promise<Result>, write?: (pixels: Uint8Array) => Promise<void>) {
  const bundle = await Bun.build({
    entrypoints: [join(import.meta.dir, 'PortalRenderer.ts')],
    target: 'browser',
    minify: true,
  })
  const script = bundle.outputs.find(file => file.kind === 'entry-point')
  if (!script) {
    throw new AggregateError(bundle.logs, 'Bundling the portal failed.')
  }
  const frameBytes = input.size ** 2 * 4
  // WebGPU needs a secure context. Serve only the renderer, not the gallery.
  await using server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    maxRequestBodySize: frameBytes,
    routes: {
      '/frame': {
        async POST(request) {
          const bytes = await request.bytes()
          if (!write || bytes.length !== frameBytes) {
            return new Response('Unexpected portal frame.', {status: 400})
          }
          await write(bytes)
          return new Response(null, {status: 204})
        },
      },
      '/': new Response('<!doctype html><link rel="icon" href="data:,">', {headers: {'Content-Type': 'text/html'}}),
      '/PortalRenderer.ts': new Response(script, {headers: {'Content-Type': 'text/javascript'}}),
    },
  })
  await using browser = await puppeteer.launch({
    channel: 'chrome',
    executablePath: Bun.env.BROWSER,
    headless: true,
    // Keep lossless exports repeatable, including the RGB bytes of transparent pixels.
    args: ['--disable-features=NoisedCanvasReadback'],
    // Otherwise DevTools copies every frame’s entire POST body back to Puppeteer as base64.
    networkEnabled: false,
  })
  const page = await browser.newPage()
  await page.goto(server.url.href)
  const renderer = await page.evaluateHandle(async options => {
    const {default: Renderer} = await import('./PortalRenderer.ts')
    return new Renderer(options)
  }, input)
  try {
    return await capture(renderer)
  } finally {
    await renderer.evaluate(instance => instance.disposeAsync())
  }
}

function scoreVolume(audio: boolean | number | string = true) {
  const value = String(audio)
  if (value === 'true' || value === 'false') {
    return Number(value === 'true')
  }
  if (!/^\d{1,3}$/.test(value) || Number(value) > 100) {
    throw new Error('--audio must be true, false or a whole percentage from 0 to 100.')
  }
  return Number(value) / 100
}
function outputFile(effect: Effect, extension: string, file?: string) {
  const stem = 'ring' in effect ? `ring/${effect.ring}` : ('trail' in effect ? `trail/${effect.trail}` : `inhalation/${effect.inhalation}`)
  return file === undefined ? join(repositoryRoot, 'out', `${stem}-${timestamp()}.${extension}`) : resolve(file)
}
