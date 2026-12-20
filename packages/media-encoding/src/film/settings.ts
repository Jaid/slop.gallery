import {extname} from 'node:path'

import {av1Crf, av1Preset} from '../av1.ts'

export const frameFormats = ['jxl', 'avif', 'webm'] as const
export type FrameFormat = typeof frameFormats[number]
export const filmJxlEffort = 6
export const defaultFps = 60
// On the Antiphon orbit at 720p, CRF 40 at preset 3 takes 47% off CRF 30 at preset 5 for a VMAF of 96.1 instead of 97.0. See https://av1bench.hive.lan.
const avifCrf = 40
const avifPreset = 3

export const codecOptions = {
  crf: {type: 'string'},
  'fast-decode': {type: 'string'},
  'keyframe-interval': {type: 'string'},
  preset: {type: 'string'},
} as const
export type CodecOptions = Partial<Record<keyof typeof codecOptions, number | string>>
export const codecHelp = `  --crf <1–63>            AV1 quality, lower is better. Default: ${avifCrf} for .avif, ${av1Crf} for .webm
  --keyframe-interval <n> at most how many frames AV1 runs from one keyframe to the next; small values like 6 make seeking faster and files larger. Default: the encoder’s own, about 5 s
  --fast-decode <0–2>     SVT-AV1 fast-decode level; from 1 on, split each frame into four tiles the decoder can process in parallel. Default: 0
  --preset <number>       SVT-AV1 preset, lower compresses better and encodes slower. Default: ${avifPreset} for .avif, ${av1Preset} for .webm`

export function frameFormat(output: string) {
  const extension = extname(output).slice(1).toLowerCase()
  const format = frameFormats.find(name => name === extension)
  if (!format) {
    throw new Error(`--output-file must end with one of: ${frameFormats.map(name => `.${name}`).join(', ')}.`)
  }
  return format
}

export function validateFrameSize(format: FrameFormat, width: number, height: number, flags = '--width and --height') {
  if (![width, height].every(side => Number.isSafeInteger(side) && side > 0)) {
    throw new RangeError(`${flags} must be positive whole numbers of pixels.`)
  }
  if (format !== 'jxl' && (width % 2 || height % 2 || width < 32 || height < 32)) {
    throw new RangeError(`${flags} must be even and at least 32 pixels for 4:2:0 AV1 in .${format}.`)
  }
}

/** Resolve both CLI strings and programmatic options before starting a renderer. */
export function filmSettings(output: string, options: CodecOptions & {fps?: number | string} = {}) {
  const format = frameFormat(output)
  const fps = Number(options.fps ?? defaultFps)
  // Millisecond timestamps in the APNG pipe; SVT-AV1’s own limit for video.
  const maximum = format === 'jxl' ? 1000 : 240
  if (!(fps > 0 && fps <= maximum)) {
    throw new RangeError(`--fps must be positive and at most ${maximum} for .${format}.`)
  }
  const interval = options['keyframe-interval']
  return {
    format,
    output,
    fps,
    crf: integer('crf', options.crf ?? (format === 'avif' ? avifCrf : av1Crf), 1, 63),
    fastDecode: integer('fast-decode', options['fast-decode'] ?? 0, 0, 2),
    keyframeInterval: interval === undefined ? undefined : integer('keyframe-interval', interval, 1),
    preset: integer('preset', options.preset ?? (format === 'avif' ? avifPreset : av1Preset), -1, 13),
  }
}

function integer(name: string, value: number | string, min: number, max = Number.MAX_SAFE_INTEGER) {
  const number = Number(value)
  if (!String(value).trim() || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new RangeError(`--${name} must be a whole number ${max === Number.MAX_SAFE_INTEGER ? `of at least ${min}` : `from ${min} to ${max}`}.`)
  }
  return number
}
