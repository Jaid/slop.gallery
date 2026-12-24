import type {InhalationId} from '#src/inhalations/choice.ts'
import type {FusionFilmOptions} from './lib/capturePortal.ts'
import type {AudioTrack} from 'media-encoding/film'

import {parseArgs} from 'node:util'

import {sampleRate, soundFor} from '#src/lib/audio/inhalation/choice.ts'
import {synthesize} from '#src/lib/audio/inhalation/presets.ts'
import {ramp} from '#src/lib/gallery/fusion/ramp.ts'

import {designs, inhalationHelp, inhalationSetup} from './lib/captureInhalation.ts'
import {filmPortal, fusionFilm, fusionOptions} from './lib/capturePortal.ts'
import {filmOutputHelp, filmOutputOptions, reportFilm} from './lib/filmOutput.ts'

const help = `Usage: bun scripts/filmInhalation.ts <inhalation-id> [options]

Films one inhalation from the burst to the first introduction, with a fixed camera and no room, ingredients, sparks or shockwave. JPEG XL and AVIF keep the transparent background. WebM shows the glow over black.

Inhalations: ${designs}

Options:
  --lifetime <factor|time>       length as a multiple of the fusion’s inhalation or in seconds, like 2s. Default: 1
  --audio <true|false|0–100>     the inhalation’s stereo score, at full volume, muted or at a percentage. Default: true
${inhalationHelp}
${filmOutputHelp('out/inhalation/<inhalation-id>-<timestamp>.animated.jxl')}
  -h, --help                     show this help

Opus sound goes inside WebM or in a neighboring .opus file for animated images.
Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and ffmpeg on PATH, plus cjxl for .jxl. No gallery build needed.`

export type FilmInhalationOptions = FusionFilmOptions & {inhalation: InhalationId}

export function inhalationFilm(options: Omit<FilmInhalationOptions, 'inhalation'> & {inhalation: string}) {
  return fusionFilm(options, inhalationSetup(options))
}

/** Play only this design’s cue, not the surrounding fusion. Its accent lands on the snap even when the lifetime changes. The film ends at the first introduction, so what would ring on past it fades out there. */
export function inhalationAudio({frame, volume}: ReturnType<typeof inhalationFilm>): AudioTrack | undefined {
  if (!volume) {
    return
  }
  const length = Math.round(frame.life * sampleRate)
  const {left, right} = synthesize(soundFor[frame.inhalation], length)
  const samples = new Float32Array(length * 2)
  for (let index = 0; index < length; index++) {
    const share = volume * ramp(0, 0.13, (length - 1 - index) / sampleRate)
    samples[index * 2] = left[index] * share
    samples[index * 2 + 1] = right[index] * share
  }
  return {
    channels: 2,
    sampleRate,
    samples,
  }
}

export default async function filmInhalation(options: FilmInhalationOptions) {
  const film = inhalationFilm(options)
  return filmPortal(film, inhalationAudio(film))
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...fusionOptions,
      ...filmOutputOptions,
      audio: {type: 'string'},
    },
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one inhalation. Use --help for usage.')
    }
    reportFilm(await filmInhalation({
      ...values,
      inhalation: positionals[0] as InhalationId,
    }))
  }
}
