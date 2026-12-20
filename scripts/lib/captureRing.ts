import type {PortalRingId} from '#src/portal_rings/index.ts'
import type RingRenderer from './ringSnapshot.ts'
import type {RingFrame} from './ringSnapshot.ts'
import type {JSHandle} from 'puppeteer-core'

import {join} from 'forward-slash-path'
import puppeteer from 'puppeteer-core'

import {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import {ringChoices} from '#src/portal_rings/index.ts'

export const ringSize = 2160
export const ringIds = ringChoices.map(ring => ring.id).join(', ')
export const ringOptions = {
  lifetime: {type: 'string'},
  'portal-opacity': {type: 'string'},
  strength: {type: 'string'},
  'output-file': {type: 'string'},
  help: {
    type: 'boolean',
    short: 'h',
  },
} as const

export type RingOptions = {
  'output-file'?: string
  /** opacity of the portal and its halo, from 0 to 1 */
  'portal-opacity'?: number | string
  ring: PortalRingId
  /** brightness of the ring, independent of the portal */
  strength?: number | string
}

export function inRange(name: string, value: number | string, min: number, max = Infinity) {
  const number = Number(value)
  if (!String(value).trim() || !Number.isFinite(number) || number < min || number > max) {
    throw new Error(`--${name} must be a number ${max === Infinity ? `of at least ${min}` : `from ${min} to ${max}`}.`)
  }
  return number
}

/** A lifetime without a unit is relative to the chosen design. */
export function ringSeconds(lifetime: number | string, natural: number) {
  const time = String(lifetime).trim()
  const seconds = time.endsWith('s')
  const value = seconds ? time.slice(0, -1) : time
  return value ? Number(value) * (seconds ? 1 : natural) : Number.NaN
}

export function ringSetup({ring, 'portal-opacity': opacity = 1, strength = 1}: Omit<RingOptions, 'ring'> & {ring: string}) {
  const design = ringChoices.find(choice => choice.id === ring)
  if (!design) {
    throw new Error(`Unknown ring “${ring}”. Rings: ${ringIds}.`)
  }
  return {
    design,
    appearance: {
      ring: design.id,
      portalOpacity: inRange('portal-opacity', opacity, 0, 1),
      strength: inRange('strength', strength, 0),
      palette: portalPalette,
    } as const,
  }
}

/** One private page and one WebGPU device for the entire take. Films send straight RGBA over HTTP instead of base64 through DevTools. */
export async function withRingRenderer<Result>(input: RingFrame & {size: number}, capture: (handle: JSHandle<RingRenderer>) => Promise<Result>, write?: (pixels: Uint8Array) => Promise<void>) {
  const bundle = await Bun.build({
    entrypoints: [join(import.meta.dir, 'ringSnapshot.ts')],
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
      '/ringSnapshot.ts': new Response(script, {headers: {'Content-Type': 'text/javascript'}}),
    },
  })
  await using browser = await puppeteer.launch({
    channel: 'chrome',
    executablePath: Bun.env.BROWSER,
    headless: true,
    // Otherwise DevTools copies every frame’s entire POST body back to Puppeteer as base64.
    networkEnabled: false,
  })
  const page = await browser.newPage()
  await page.goto(server.url.href)
  const renderer = await page.evaluateHandle(async options => {
    const {default: Renderer} = await import('./ringSnapshot.ts')
    return new Renderer(options)
  }, input)
  try {
    return await capture(renderer)
  } finally {
    await renderer.evaluate(instance => instance.disposeAsync())
  }
}
