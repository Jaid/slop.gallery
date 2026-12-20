import type {InhalationId} from '#src/inhalations/choice.ts'
import type {InhalationOptions} from './lib/captureInhalation.ts'
import type {PortalFilmOptions} from './lib/capturePortal.ts'
import type {AudioTrack} from 'media-encoding/film'

import {parseArgs} from 'node:util'

import {sampleRate, soundFor} from '#src/lib/audio/inhalation/choice.ts'
import {synthesize} from '#src/lib/audio/inhalation/presets.ts'

import {designs, inhalationHelp, inhalationOptions, inhalationSetup} from './lib/captureInhalation.ts'
import {filmPortal, portalFilm} from './lib/capturePortal.ts'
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

export type FilmInhalationOptions = InhalationOptions & PortalFilmOptions & {audio?: boolean | number | string}

export function inhalationFilm(options: Omit<FilmInhalationOptions, 'inhalation'> & {inhalation: string}) {
  const {appearance, natural} = inhalationSetup(options)
  const {format, encoding} = portalFilm(options, appearance, natural)
  return {
    frame: {
      ...appearance,
      age: 0,
      // Stretch the whole gesture and its score to the same whole number of frames.
      life: encoding.frameCount / encoding.fps,
    },
    volume: scoreVolume(options.audio),
    format,
    encoding,
  }
}

/** Play only this design’s cue, not the surrounding fusion. Its accent lands on the snap even when the lifetime changes. */
export function inhalationAudio({frame, volume}: ReturnType<typeof inhalationFilm>): AudioTrack | undefined {
  if (!volume) {
    return
  }
  const length = Math.round(frame.life * sampleRate)
  const {left, right} = synthesize(soundFor[frame.inhalation], length)
  const samples = new Float32Array(length * 2)
  for (let index = 0; index < length; index++) {
    samples[index * 2] = left[index] * volume
    samples[index * 2 + 1] = right[index] * volume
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
if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...inhalationOptions,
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
