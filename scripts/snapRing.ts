import type {PortalRingId} from '#src/portal_rings/index.ts'
import type {RingFrame} from './lib/ringSnapshot.ts'

import {parseArgs} from 'node:util'

import {dirname, join, relative, resolve} from 'forward-slash-path'
import fs from 'fs-extra'
import {lossyJxlOptions} from 'media-encoding'
import puppeteer from 'puppeteer-core'

import {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import {ringChoices} from '#src/portal_rings/index.ts'

import {repositoryRoot, timestamp} from './lib/headlessGallery.ts'

const size = 2160
const ids = ringChoices.map(ring => ring.id).join(', ')
const help = `Usage: bun scripts/snapRing.ts <ring-id> [options]

Photographs one portal ring around the blue and gold portal, without ingredients, on a transparent background. Writes a lossless ${size}×${size} JPEG XL.

Rings: ${ids}

Options:
  --lifetime <fraction|time>     how far through the ring’s life, from 0 to 1, or its age with an s suffix, like 0.3s. Default: 0.5
  --portal-opacity <0–1>         opacity of the portal and its halo, 0 for the ring alone. Default: 1
  --radius <number>              radius of the ring in portal radii, 1 on the rim. Default: 2
  --strength <number>            ring strength, 0 for no ring. Default: 1
  --output-file <file.jxl>       default: out/ring/<ring-id>-<timestamp>.jxl
  -h, --help                     show this help

Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and cjxl on PATH. No gallery build needed.`

export type SnapRingOptions = {
  /** fraction of the ring’s lifetime, or its age in seconds with an s suffix */
  lifetime?: number | string
  'output-file'?: string
  /** opacity of the portal and its halo, from 0 to 1 */
  'portal-opacity'?: number | string
  /** the ring’s radius in portal radii */
  radius?: number | string
  ring: PortalRingId
  /** brightness of the ring, independent of the portal */
  strength?: number | string
}

/** Resolve the playhead before starting Chrome. The rings have different lifetimes. */
export function ringFrame({ring, lifetime = 0.5, 'portal-opacity': opacity = 1, radius = 2, strength = 1}: Omit<SnapRingOptions, 'ring'> & {ring: string}): RingFrame {
  const design = ringChoices.find(choice => choice.id === ring)
  if (!design) {
    throw new Error(`Unknown ring “${ring}”. Rings: ${ids}.`)
  }
  const time = String(lifetime).trim()
  const seconds = time.endsWith('s')
  const value = seconds ? time.slice(0, -1) : time
  const age = Number(value) * (seconds ? 1 : design.lifetime)
  if (!value || !Number.isFinite(age) || age < 0 || age > design.lifetime) {
    throw new Error(`--lifetime must be a fraction from 0 to 1 or an age from 0s to ${design.lifetime}s for ${design.title}.`)
  }
  const multiple = Number(radius)
  if (!Number.isFinite(multiple) || multiple <= 0) {
    throw new Error('--radius must be a positive number of portal radii.')
  }
  const portalOpacity = Number(opacity)
  if (!String(opacity).trim() || !Number.isFinite(portalOpacity) || portalOpacity < 0 || portalOpacity > 1) {
    throw new Error('--portal-opacity must be a number from 0 to 1.')
  }
  const power = Number(strength)
  if (!String(strength).trim() || !Number.isFinite(power) || power < 0) {
    throw new Error('--strength must be a nonnegative number.')
  }
  return {
    ring: design.id,
    portalOpacity,
    strength: power,
    age,
    radius: multiple,
    palette: portalPalette,
  }
}

/** Photograph just the portal and one ring, without opening a fusion or loading a world. */
export default async function snapRing(options: SnapRingOptions) {
  const frame = ringFrame(options)
  const output = options['output-file'] === undefined ? join(repositoryRoot, 'out/ring', `${frame.ring}-${timestamp()}.jxl`) : resolve(options['output-file'])
  if (!output.toLowerCase().endsWith('.jxl')) {
    throw new Error('--output-file must name a .jxl file.')
  }
  const png = await capture(frame)
  await fs.ensureDir(dirname(output))
  await Bun.$`cjxl - ${lossyJxlOptions(0, 6)} ${output} < ${png}`.quiet()
  return {
    output,
    width: size,
    height: size,
  }
}

async function capture(frame: RingFrame) {
  const bundle = await Bun.build({
    entrypoints: [join(import.meta.dir, 'lib/ringSnapshot.ts')],
    target: 'browser',
    minify: true,
  })
  const script = bundle.outputs.find(file => file.kind === 'entry-point')
  if (!script) {
    throw new AggregateError(bundle.logs, 'Bundling the portal failed.')
  }
  // WebGPU needs a secure context. Serve only the renderer, not the gallery.
  await using server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    routes: {
      '/': new Response('<!doctype html><link rel="icon" href="data:,">', {headers: {'Content-Type': 'text/html'}}),
      '/lib/ringSnapshot.ts': new Response(script, {headers: {'Content-Type': 'text/javascript'}}),
    },
  })
  await using browser = await puppeteer.launch({
    channel: 'chrome',
    executablePath: Bun.env.BROWSER,
    headless: true,
  })
  const page = await browser.newPage()
  await page.goto(server.url.href)
  const png = await page.evaluate(async input => {
    const {default: render} = await import('./lib/ringSnapshot.ts')
    return render(input)
  }, {
    ...frame,
    size,
  })
  return Uint8Array.fromBase64(png)
}
if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      lifetime: {type: 'string'},
      'portal-opacity': {type: 'string'},
      radius: {type: 'string'},
      strength: {type: 'string'},
      'output-file': {type: 'string'},
      help: {
        type: 'boolean',
        short: 'h',
      },
    },
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one ring. Use --help for usage.')
    }
    const {output, width, height} = await snapRing({
      ...values,
      ring: positionals[0] as PortalRingId,
    })
    console.log(`Wrote ${relative(repositoryRoot, output)} (${width}×${height})`)
  }
}
