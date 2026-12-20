import type {FilmResult} from 'media-encoding/film'

import {relative} from 'forward-slash-path'
import {codecHelp, codecOptions, defaultFps, filmJxlEffort} from 'media-encoding/film'

import {repositoryRoot} from './headlessGallery.ts'

export const filmOutputOptions = {
  ...codecOptions,
  fps: {
    type: 'string',
    default: String(defaultFps),
  },
  'output-file': {type: 'string'},
} as const

export const filmOutputHelp = (file: string) => `  --output-file <file>    the extension picks the format. Default: ${file}
                          .jxl   looping lossless JPEG XL, effort ${filmJxlEffort}
                          .avif  looping lossy AVIF
                          .webm  AV1 video, with Opus if recording sound
  --fps <number>          frames per second. Default: ${defaultFps}
${codecHelp}`

export const shorten = (file: string) => {
  const inRepository = relative(repositoryRoot, file)
  return inRepository.startsWith('..') ? file : inRepository
}

export function reportFilm({audio, fps, frameCount, height, output, width}: FilmResult, details = '') {
  let sound = ''
  if (audio !== undefined) {
    sound = audio === output ? ' with sound' : `, sound in ${shorten(audio)}`
  }
  console.log(`Wrote ${shorten(output)} (${width}×${height}, ${frameCount} frames at ${fps} fps, ${(frameCount / fps).toFixed(2)} s${sound}${details})`)
}
