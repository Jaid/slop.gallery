import type {TrailDesign} from '#src/lib/gallery/fusion/trails/choice.ts'
import type {TrailInput, TrailOptions, TrailSource} from './lib/captureTrail.ts'
import type {TrailFrame} from './lib/trailSnapshot.ts'

import {parseArgs} from 'node:util'

import {portalSize, snapPortal, snapshotAge} from './lib/capturePortal.ts'
import {designs, trailHelp, trailOptions, trailSetup} from './lib/captureTrail.ts'
import {shorten} from './lib/filmOutput.ts'

const help = `Usage: bun scripts/snapTrail.ts <trail-id> [options]

Photographs the trails left by the two hidden ingredients around the blue and gold portal on a transparent background. No room, tethers, sparks or shockwave. Writes a lossless JPEG XL, ${portalSize}×${portalSize} by default.

Trails: ${designs}

Options:
  --lifetime <fraction|time>     from 0 at ignition to 1 after the fade, or an age like 1s. Default: 0.5
${trailHelp}
  --output-file <file.jxl>       default: out/trail/<trail-id>-<timestamp>.jxl
  -h, --help                     show this help

Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and cjxl on PATH. No gallery build needed.`

export type SnapTrailOptions = TrailOptions

export function trailFrame(options: TrailInput): TrailFrame {
  const {appearance, natural} = trailSetup(options)
  return {
    ...appearance,
    age: snapshotAge(options.lifetime, natural),
    life: natural,
  }
}

export default async function snapTrail(options: SnapTrailOptions) {
  return snapPortal(trailFrame(options), options['output-file'])
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: trailOptions,
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one trail. Use --help for usage.')
    }
    const {output, width, height} = await snapTrail({
      ...values,
      trail: positionals[0] as TrailDesign,
      source: values.source as TrailSource | undefined,
    })
    console.log(`Wrote ${shorten(output)} (${width}×${height})`)
  }
}
