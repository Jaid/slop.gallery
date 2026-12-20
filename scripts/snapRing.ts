import type {PortalRingId} from '#src/portal_rings/index.ts'
import type {RingOptions} from './lib/captureRing.ts'
import type {RingFrame} from './lib/ringSnapshot.ts'

import {parseArgs} from 'node:util'

import {portalHelp, portalOptions, portalSize, snapPortal, snapshotAge} from './lib/capturePortal.ts'
import {ringIds, ringSetup} from './lib/captureRing.ts'
import {shorten} from './lib/filmOutput.ts'

const help = `Usage: bun scripts/snapRing.ts <ring-id> [options]

Photographs one portal ring around the blue and gold portal, without ingredients, on a transparent background. Writes a lossless JPEG XL, ${portalSize}×${portalSize} by default.

Rings: ${ringIds}

Options:
  --lifetime <fraction|time>     how far through the ring’s life, from 0 to 1, or its age with an s suffix, like 0.3s. Default: 0.5
  --radius <number>              radius of the ring in portal radii, 1 on the rim. Default: 2
${portalHelp('ring')}
  --output-file <file.jxl>       default: out/ring/<ring-id>-<timestamp>.jxl
  -h, --help                     show this help

Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and cjxl on PATH. No gallery build needed.`

export type SnapRingOptions = RingOptions & {
  /** the ring’s radius in portal radii */
  radius?: number | string
}

/** Resolve the playhead before starting Chrome. The rings have different lifetimes. */
export function ringFrame({lifetime, radius = 2, ...options}: Omit<SnapRingOptions, 'ring'> & {ring: string}): RingFrame {
  const {design, appearance} = ringSetup(options)
  const age = snapshotAge(lifetime, design.lifetime)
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
  return snapPortal(ringFrame(options), options['output-file'])
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...portalOptions,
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
    console.log(`Wrote ${shorten(output)} (${width}×${height})`)
  }
}
