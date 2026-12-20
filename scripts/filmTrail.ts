import type {TrailDesign} from '#src/lib/gallery/fusion/trails/choice.ts'
import type {FusionFilmOptions} from './lib/capturePortal.ts'
import type {TrailInput, TrailOptions, TrailSource} from './lib/captureTrail.ts'

import {parseArgs} from 'node:util'

import {filmPortal, fusionFilm} from './lib/capturePortal.ts'
import {designs, trailAudio, trailHelp, trailOptions, trailSetup} from './lib/captureTrail.ts'
import {filmOutputHelp, filmOutputOptions, reportFilm} from './lib/filmOutput.ts'

const help = `Usage: bun scripts/filmTrail.ts <trail-id> [options]

Films the trails left by the two hidden ingredients from ignition through release and the last of the dissolve. The camera stays put. JPEG XL and AVIF keep the transparent background. WebM shows the glow over black.

Trails: ${designs}

Options:
  --lifetime <factor|time>       length as a multiple of the whole whirl and fade or in seconds, like 2s. Default: 1
  --audio <true|false|0–100>     the fusion’s whirl and release, at full volume, muted or at a percentage. Default: true
${trailHelp}
${filmOutputHelp('out/trail/<trail-id>-<timestamp>.animated.jxl')}
  -h, --help                     show this help

Opus sound goes inside WebM or in a neighboring .opus file for animated images.
Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and ffmpeg on PATH, plus cjxl for .jxl. No gallery build needed.`

export type FilmTrailOptions = TrailOptions & FusionFilmOptions

export function trailFilm(options: TrailInput & FusionFilmOptions) {
  return fusionFilm(options, trailSetup(options))
}

export default async function filmTrail(options: FilmTrailOptions) {
  const film = trailFilm(options)
  return filmPortal(film, trailAudio(film.frame, film.volume))
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...trailOptions,
      ...filmOutputOptions,
      audio: {type: 'string'},
    },
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one trail. Use --help for usage.')
    }
    reportFilm(await filmTrail({
      ...values,
      source: values.source as TrailSource | undefined,
      trail: positionals[0] as TrailDesign,
    }))
  }
}
