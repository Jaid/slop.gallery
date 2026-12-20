import type {PortalRingId} from '#src/portal_rings/index.ts'
import type {RingOptions} from './lib/captureRing.ts'
import type {RingFrame} from './lib/ringSnapshot.ts'

import {parseArgs} from 'node:util'

import {dirname, join, relative, resolve} from 'forward-slash-path'
import fs from 'fs-extra'
import {lossyJxlOptions} from 'media-encoding'

import {ringIds, ringOptions, ringScaleHelp, ringSeconds, ringSetup, ringSize as size, withRingRenderer} from './lib/captureRing.ts'
import {repositoryRoot, timestamp} from './lib/headlessGallery.ts'

const help = `Usage: bun scripts/snapRing.ts <ring-id> [options]

Photographs one portal ring around the blue and gold portal, without ingredients, on a transparent background. Writes a lossless ${size}×${size} JPEG XL.

Rings: ${ringIds}

Options:
  --lifetime <fraction|time>     how far through the ring’s life, from 0 to 1, or its age with an s suffix, like 0.3s. Default: 0.5
  --portal-opacity <0–1>         opacity of the portal and its halo, 0 for the ring alone. Default: 1
  --radius <number>              radius of the ring in portal radii, 1 on the rim. Default: 2
${ringScaleHelp}
  --strength <number>            ring strength, 0 for no ring. Default: 1
  --output-file <file.jxl>       default: out/ring/<ring-id>-<timestamp>.jxl
  -h, --help                     show this help

Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and cjxl on PATH. No gallery build needed.`

export type SnapRingOptions = RingOptions & {
  /** fraction of the ring’s lifetime, or its age in seconds with an s suffix */
  lifetime?: number | string
  /** the ring’s radius in portal radii */
  radius?: number | string
}

/** Resolve the playhead before starting Chrome. The rings have different lifetimes. */
export function ringFrame({lifetime = 0.5, radius = 2, ...options}: Omit<SnapRingOptions, 'ring'> & {ring: string}): RingFrame {
  const {design, appearance} = ringSetup(options)
  const age = ringSeconds(lifetime, design.lifetime)
  if (!Number.isFinite(age) || age < 0 || age > design.lifetime) {
    throw new Error(`--lifetime must be a fraction from 0 to 1 or an age from 0s to ${design.lifetime}s for ${design.title}.`)
  }
  const multiple = Number(radius)
  if (!Number.isFinite(multiple) || multiple <= 0) {
    throw new Error('--radius must be a positive number of portal radii.')
  }
  return {
    ...appearance,
    age,
    life: design.lifetime,
    // Hold the ring at the requested radius while the design runs its own animation.
    way: {
      ...design.ownWay(design.speedFor(design.lifetime)),
      start: multiple,
      end: multiple,
    },
  }
}

/** Photograph just the portal and one ring, without opening a fusion or loading a world. */
export default async function snapRing(options: SnapRingOptions) {
  const frame = ringFrame(options)
  const output = options['output-file'] === undefined ? join(repositoryRoot, 'out/ring', `${frame.ring}-${timestamp()}.jxl`) : resolve(options['output-file'])
  if (!output.toLowerCase().endsWith('.jxl')) {
    throw new Error('--output-file must name a .jxl file.')
  }
  const png = Uint8Array.fromBase64(await withRingRenderer(frame, renderer => renderer.evaluate(instance => instance.snapshot())))
  await fs.ensureDir(dirname(output))
  await Bun.$`cjxl - ${lossyJxlOptions(0, 6)} ${output} < ${png}`.quiet()
  return {
    output,
    width: size,
    height: size,
  }
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...ringOptions,
      radius: {type: 'string'},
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
