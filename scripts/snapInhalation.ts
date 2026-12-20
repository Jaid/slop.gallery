import type {InhalationId} from '#src/inhalations/choice.ts'
import type {InhalationOptions} from './lib/captureInhalation.ts'
import type {InhalationFrame} from './lib/inhalationSnapshot.ts'

import {parseArgs} from 'node:util'

import {designs, inhalationHelp, inhalationOptions, inhalationSetup} from './lib/captureInhalation.ts'
import {portalSize, snapPortal, snapshotAge} from './lib/capturePortal.ts'
import {shorten} from './lib/filmOutput.ts'

const help = `Usage: bun scripts/snapInhalation.ts <inhalation-id> [options]

Photographs one inhalation and the blue and gold ember on a transparent background, without a room, ingredients, sparks or a shockwave. Writes a lossless JPEG XL, ${portalSize}×${portalSize} by default.

Inhalations: ${designs}

Options:
  --lifetime <fraction|time>     from 0 at the burst to 1 at the first introduction, or an age like 0.4s. Default: 0.5 (the snap)
${inhalationHelp}
  --output-file <file.jxl>       default: out/inhalation/<inhalation-id>-<timestamp>.jxl
  -h, --help                     show this help

Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and cjxl on PATH. No gallery build needed.`

export type SnapInhalationOptions = InhalationOptions

export function inhalationFrame(options: Omit<SnapInhalationOptions, 'inhalation'> & {inhalation: string}): InhalationFrame {
  const {appearance, natural} = inhalationSetup(options)
  return {
    ...appearance,
    age: snapshotAge(options.lifetime, natural),
    life: natural,
  }
}

export default async function snapInhalation(options: SnapInhalationOptions) {
  return snapPortal(inhalationFrame(options), options['output-file'])
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: inhalationOptions,
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one inhalation. Use --help for usage.')
    }
    const {output, width, height} = await snapInhalation({
      ...values,
      inhalation: positionals[0] as InhalationId,
    })
    console.log(`Wrote ${shorten(output)} (${width}×${height})`)
  }
}
