import type {TweenCurve} from '#src/lib/tweens.ts'
import type {PortalRingId, RingWay} from '#src/portal_rings/index.ts'
import type {PortalFilmOptions} from './lib/capturePortal.ts'

import {parseArgs} from 'node:util'

import {tweenCurves} from '#src/lib/tweens.ts'

import {filmPortal, inRange, portalFilm, portalHelp, portalOptions, portalSeconds} from './lib/capturePortal.ts'
import {ringIds, ringSetup} from './lib/captureRing.ts'
import {filmOutputHelp, filmOutputOptions, reportFilm} from './lib/filmOutput.ts'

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
${portalHelp('ring')}
${filmOutputHelp('out/ring/<ring-id>-<timestamp>.animated.jxl')}
  -h, --help                     show this help

As in the fusion editor, coast covers 95% of the distance in the travel time and creeps on afterward. A linear Shockwave keeps going at the same speed. Equal radii hold the ring in place.
Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and ffmpeg on PATH, plus cjxl for .jxl. No gallery build needed.`

export type FilmRingOptions = PortalFilmOptions & {
  /** seconds the ring travels, independently of how long it lives */
  duration?: number | string
  easing?: TweenCurve
  elasticness?: number | string
  'end-radius'?: number | string
  ring: PortalRingId
  'start-radius'?: number | string
  superellipse?: number | string
}

/** Resolve travel and framing at the exact times the encoder will see, including any overshoot between the endpoints. */
export function ringFilm(options: Omit<FilmRingOptions, 'easing' | 'ring'> & {
  easing?: string
  ring: string
}) {
  const {appearance, design} = ringSetup(options)
  const {life, format, encoding} = portalFilm(options, appearance, design.lifetime)
  const {fps, frameCount} = encoding
  const curve = tweenCurves.find(name => name === (options.easing ?? design.curve))
  if (!curve) {
    throw new Error(`--easing must be one of: ${curves}.`)
  }
  const duration = portalSeconds(options.duration ?? life, 1)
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
      way,
      widest,
    },
    format,
    encoding,
  }
}

export default async function filmRing(options: FilmRingOptions) {
  return filmPortal(ringFilm(options))
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...portalOptions,
      'start-radius': {type: 'string'},
      'end-radius': {type: 'string'},
      easing: {type: 'string'},
      duration: {type: 'string'},
      elasticness: {type: 'string'},
      superellipse: {type: 'string'},
      ...filmOutputOptions,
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
