import type {TweenCurve} from '#src/lib/tweens.ts'
import type {PortalRingId, RingWay} from '#src/portal_rings/index.ts'
import type {RingOptions} from './lib/captureRing.ts'

import {parseArgs} from 'node:util'

import {createTransparentFrameSink} from 'capture-session/script'
import {dirname, extname, join, relative, resolve} from 'forward-slash-path'
import fs from 'fs-extra'

import {tweenCurves} from '#src/lib/tweens.ts'

import {inRange, ringIds, ringOptions, ringSeconds, ringSetup, ringSize, withRingRenderer} from './lib/captureRing.ts'
import {repositoryRoot, timestamp} from './lib/headlessGallery.ts'

const curves = tweenCurves.join(', ')
const defaultCrf = 20
const help = `Usage: bun scripts/filmRing.ts <ring-id> [options]

Films one portal ring from emission through its fade, with a fixed camera, a transparent background and no ingredients. The output extension selects looping animated AVIF (.avif) or VP9 with alpha (.mkv, .webm).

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
  --fps <number>                 frames per second. Default: 60
  --size <pixels>                even side length of the square film. Default: ${ringSize}
  --crf <0–63>                   lower is higher quality. Default: ${defaultCrf}
  --output-file <file>           default: out/ring/<ring-id>-<timestamp>.webm
  -h, --help                     show this help

As in the fusion editor, coast covers 95% of the distance in the travel time and creeps on afterward. A linear Shockwave keeps going at the same speed. Equal radii hold the ring in place.
Uses a private headless Chrome with WebGPU (set BROWSER to override the executable) and ffmpeg on PATH. No gallery build needed.`

export type FilmRingOptions = RingOptions & {
  crf?: number | string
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
  const output = options['output-file'] === undefined ? join(repositoryRoot, 'out/ring', `${design.id}-${timestamp()}.webm`) : resolve(options['output-file'])
  const extension = extname(output).slice(1).toLowerCase()
  const format = (['avif', 'mkv', 'webm'] as const).find(name => name === extension)
  if (!format) {
    throw new Error('--output-file must end in .avif, .mkv or .webm.')
  }
  const life = ringSeconds(options.lifetime ?? 1, design.lifetime)
  if (!Number.isFinite(life) || life <= 0) {
    throw new Error('--lifetime must be a positive multiplier or a time like 1.5s.')
  }
  const fps = inRange('fps', options.fps ?? 60, 1, 1000)
  const frameCount = Math.round(life * fps)
  if (!Number.isSafeInteger(frameCount) || frameCount < 2) {
    throw new Error('--lifetime and --fps must give at least two frames.')
  }
  // Each side is sampled twice, up to WebGPU’s default texture limit of 8192.
  const size = inRange('size', options.size ?? ringSize, 2, 4096)
  if (size % 2 !== 0) {
    throw new Error('--size must be an even number of pixels.')
  }
  const crf = inRange('crf', options.crf ?? defaultCrf, 0, 63)
  if (!Number.isInteger(crf)) {
    throw new TypeError('--crf must be a whole number.')
  }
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
      crf,
      fps,
      frameCount,
      height: size,
      output,
      width: size,
    },
  }
}

export default async function filmRing(options: FilmRingOptions) {
  const {frame, format, encoding} = ringFilm(options)
  const {fps, frameCount, height, output, width} = encoding
  await fs.ensureDir(dirname(output))
  // Publish only a complete film. In particular, a failed take must not truncate an earlier one at the same path.
  await using scratch = await fs.promises.mkdtempDisposable(join(dirname(output), '.film-ring-'))
  const video = join(scratch.path, `ring.${format}`)
  const sink = createTransparentFrameSink(format, {
    ...encoding,
    output: video,
  })
  try {
    await withRingRenderer(frame, async renderer => {
      for (let index = 0; index < frameCount; index++) {
        await renderer.evaluate((instance, age) => instance.send(age), index / fps)
      }
    }, sink.write)
    await sink.finish()
  } catch (error) {
    sink.abort()
    throw error
  }
  await fs.rename(video, output)
  return {
    output,
    width,
    height,
    frameCount,
    fps,
  }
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
      fps: {type: 'string'},
      size: {type: 'string'},
      crf: {type: 'string'},
    },
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length !== 1) {
      throw new Error('Specify exactly one ring. Use --help for usage.')
    }
    const {output, width, height, fps, frameCount} = await filmRing({
      ...values,
      easing: values.easing as TweenCurve | undefined,
      ring: positionals[0] as PortalRingId,
    })
    console.log(`Wrote ${relative(repositoryRoot, output)} (${width}×${height}, ${frameCount} frames at ${fps} fps)`)
  }
}
