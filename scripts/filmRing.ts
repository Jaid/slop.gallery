import type {TweenCurve} from '#src/lib/tweens.ts'
import type {PortalRingId, RingWay} from '#src/portal_rings/index.ts'
import type {RingOptions} from './lib/captureRing.ts'
import type {CodecOptions} from 'media-encoding/film'

import {parseArgs} from 'node:util'

import {join, resolve} from 'forward-slash-path'
import {filmSettings, FrameSink, validateFrameSize} from 'media-encoding/film'

import {tweenCurves} from '#src/lib/tweens.ts'

import {inRange, ringIds, ringOptions, ringSeconds, ringSetup, ringSize, withRingRenderer} from './lib/captureRing.ts'
import {filmOutputHelp, filmOutputOptions, reportFilm} from './lib/filmOutput.ts'
import {repositoryRoot, timestamp} from './lib/headlessGallery.ts'

const curves = tweenCurves.join(', ')
const help = `Usage: bun scripts/filmRing.ts <ring-id> [options]

Films one portal ring from emission through its fade, with a fixed camera and no ingredients. JPEG XL and AVIF keep the transparent background. WebM shows the glow over black. There is no sound.

Rings: ${ringIds}

Options:
  --start-radius <number>        radius at emission, in portal radii. Default: 1 (the rim)
  --end-radius <number>          target radius. Default: 1 plus the design’s reach
  --easing <curve>               ${curves}. Default: coast, linear for Shockwave
  --duration <seconds>           travel time, independent of the fade. Default: the whole lifetime
  --elasticness <0–1>            how far pop, smooth and spring overshoot or bounce rebounds. Default: 0.1
  --superellipse <−4–4>          superellipse K, like --superellipse=-1 for a scoop. Default: 1 (round)
  --lifetime <factor|time>       length of the film as a multiple of the design’s life or in seconds, like 2s. Default: 1
  --portal-opacity <0–1>         opacity of the portal and its halo, 0 for the ring alone. Default: 1
  --strength <number>            ring strength, 0 for no ring. Default: 1
  --size <pixels>                side length of the square film, an even number ≥ 32 for AV1. Default: ${ringSize}
${filmOutputHelp('out/ring/<ring-id>-<timestamp>.animated.jxl')}
  -h, --help                     show this help

As in the fusion editor, coast covers 95% of the distance in the travel time and creeps on afterward. A linear Shockwave keeps going at the same speed. Equal radii hold the ring in place.
Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and ffmpeg on PATH, plus cjxl for .jxl. No gallery build needed.`

export type FilmRingOptions = RingOptions & CodecOptions & {
  /** seconds the ring travels, independently of how long it lives */
  duration?: number | string
  easing?: TweenCurve
  elasticness?: number | string
  'end-radius'?: number | string
  fps?: number | string
  /** multiple of the design’s lifetime, or seconds with an s suffix */
  lifetime?: number | string
  size?: number | string
  'start-radius'?: number | string
  superellipse?: number | string
}

/** Resolve travel and framing at the exact times the encoder will see, including any overshoot between the endpoints. */
export function ringFilm(options: Omit<FilmRingOptions, 'easing' | 'ring'> & {
  easing?: string
  ring: string
}) {
  const {appearance, design} = ringSetup(options)
  const output = options['output-file'] === undefined ? join(repositoryRoot, 'out/ring', `${design.id}-${timestamp()}.animated.jxl`) : resolve(options['output-file'])
  const settings = filmSettings(output, options)
  const {format, fps} = settings
  const life = ringSeconds(options.lifetime ?? 1, design.lifetime)
  if (!Number.isFinite(life) || life <= 0) {
    throw new Error('--lifetime must be a positive multiplier or a time like 1.5s.')
  }
  const frameCount = Math.round(life * fps)
  if (!Number.isSafeInteger(frameCount) || frameCount < 2) {
    throw new Error('--lifetime and --fps must give at least two frames.')
  }
  // Each side is sampled twice, up to WebGPU’s default texture limit of 8192.
  const size = inRange('size', options.size ?? ringSize, 2, 4096)
  validateFrameSize(format, size, size, '--size')
  const curve = tweenCurves.find(name => name === (options.easing ?? design.curve))
  if (!curve) {
    throw new Error(`--easing must be one of: ${curves}.`)
  }
  const duration = ringSeconds(options.duration ?? life, 1)
  if (!Number.isFinite(duration) || duration < 0.01) {
    throw new Error('--duration must be at least 0.01 seconds.')
  }
  const way: RingWay = {
    curve,
    duration,
    elasticness: inRange('elasticness', options.elasticness ?? 0.1, 0, 1),
    start: inRange('start-radius', options['start-radius'] ?? 1, 0),
    end: inRange('end-radius', options['end-radius'] ?? 1 + design.reach, 0),
    superellipse: inRange('superellipse', options.superellipse ?? 1, -4, 4),
    linked: false,
  }
  let widest = 1
  if (design.id !== 'none') {
    for (let index = 0; index < frameCount; index++) {
      widest = Math.max(widest, design.travel(index / fps, way).zoom)
    }
  }
  return {
    frame: {
      ...appearance,
      age: 0,
      life,
      size,
      way,
      widest,
    },
    format,
    encoding: {
      ...settings,
      transparent: true,
      frameCount,
      height: size,
      width: size,
    },
  }
}

export default async function filmRing(options: FilmRingOptions) {
  const {frame, encoding} = ringFilm(options)
  const {fps, frameCount} = encoding
  await using sink = new FrameSink(encoding)
  await withRingRenderer(frame, async renderer => {
    for (let index = 0; index < frameCount; index++) {
      await renderer.evaluate((instance, age) => instance.send(age), index / fps)
    }
  }, sink.write)
  return await sink.finish()
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...ringOptions,
      'start-radius': {type: 'string'},
      'end-radius': {type: 'string'},
      easing: {type: 'string'},
      duration: {type: 'string'},
      elasticness: {type: 'string'},
      superellipse: {type: 'string'},
      ...filmOutputOptions,
      size: {type: 'string'},
    },
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one ring. Use --help for usage.')
    }
    reportFilm(await filmRing({
      ...values,
      easing: values.easing as TweenCurve | undefined,
      ring: positionals[0] as PortalRingId,
    }))
  }
}
