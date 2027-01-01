import type {CameraView, TurntablePose} from '#src/lib/diagnostics.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {GalleryValues, LooseOptions} from './lib/headlessGallery.ts'

import {parseArgs} from 'node:util'

import {endWarmup, waitForLoadingItems} from 'capture-session/script'
import {join, resolve} from 'forward-slash-path'
import fs from 'fs-extra'
import {degreesToRadians, vec3} from 'math'
import {filmSettings, FrameSink} from 'media-encoding/film'

import {frameIds} from '#src/frames/lib/frameParameter.ts'
import {readRoom} from '#src/lib/gallery/spawn.ts'
import {defaultPortraitArea} from '#src/lib/placement/portraitSlots.ts'
import {allArtworks as artworks} from '#src/portfolios/index.ts'
import {readTurntable} from '#src/worlds/sandbox/turntable.ts'

import {filmOutputHelp, filmOutputOptions, reportFilm} from './lib/filmOutput.ts'
import {GalleryTake} from './lib/GalleryTake.ts'
import {galleryHelp, galleryOptions, normalizeOptions, openHeadlessGallery, parseNumbers, repositoryRoot, resolveGallerySetup, resolveSettle, serveFile, timestamp, waitForFrames, warnAboutDevServer} from './lib/headlessGallery.ts'

/** query options this script sets itself from its own, and `?ratio`, the canvas’ width per height, which the video’s size sets instead, while --ratio is the work’s */
const ownQueryOptions = ['frame', 'ratio', 'turntable', 'turntable_area', 'turntable_ratio']
const frameGalleryOptions = Object.fromEntries(Object.entries(galleryOptions).filter(([key]) => !ownQueryOptions.includes(key))) as typeof galleryOptions
const videoSize = 2160
const help = `Usage: bun scripts/renderFrame.ts <frame-id> [options]

Films a frame turning in the air, so it shows from every side, its back included: the Sandbox’s turntable (?turntable) floats a work in the frame in front of the Cell’s east wall, and the still camera films it turning round from the front, by default once in 12 s at 60 fps into a ${videoSize}×${videoSize} AV1 video that loops seamlessly.
Serves the build --target names, dist unless told otherwise, or starts a private Vite dev server with --target false, and a private headless browser; never touches the visible browser. The engine clock is virtual: every frame turns the work by exactly its share of the turn, however long it takes to render.

Frames: ${frameIds.join(', ')}

Options:
  --artwork <id|file|url> the work in the frame: an artwork of the catalog by its id, an image file, which the script serves to the page, or an image URL. Default: ${artworks[0].id}
                          ${artworks.map(artwork => artwork.id).join(', ')}
  --ratio <width:height>  the work’s width per height, like 3:2, 3/2 or 1.5; the image is cropped to it evenly on both sides. Default: the artwork’s catalog ratio, or an image’s own aspect
  --area <cm²>            the work’s frame area in square centimeters, which sets its size together with the ratio. Default: ${defaultPortraitArea}
  --seconds <number>      length of the film. Default: 12
  --turns <number>        how often the work turns round in that time; whole turns loop seamlessly. Default: 1
  --fov <degrees>         the camera’s vertical field of view; it stands back as far as it takes to keep the turning frame in view. Default: 36
  --settle-frames <n>     frames rendered at each frame’s moment before it is captured, so temporal antialiasing converges. Default: 8
  --settle <frames>       wall-clock frames to render before recording. Default: 2
${filmOutputHelp('out/frame/<frame-id>-<timestamp>.webm')}
${galleryHelp(videoSize, {
  ratio: 1,
  without: ownQueryOptions,
})}
  -h, --help              show this help

Very large works stand the camera so far back that the Cell’s chandelier can come into view; a wider --fov brings it closer again.
With --scale above 1, every frame renders at that many times the size and is downsampled to --width × --height with Lanczos in linear light.
With --audio true, the game’s sound renders offline as Opus, inside WebM or beside the animated image.

Set BROWSER to a Chromium executable with WebGPU support. ffmpeg (and cjxl for .jxl) must be on PATH.`
const frameRoot = join(repositoryRoot, 'out', 'frame')
const renderFrameOptions = {
  ...frameGalleryOptions,
  area: {type: 'string'},
  artwork: {type: 'string'},
  ...filmOutputOptions,
  fov: {
    type: 'string',
    default: '36',
  },
  ratio: {type: 'string'},
  seconds: {
    type: 'string',
    default: '12',
  },
  settle: {
    type: 'string',
    default: '2',
  },
  'settle-frames': {
    type: 'string',
    default: '8',
  },
  turns: {
    type: 'string',
    default: '1',
  },
} as const
/** how far the camera looks down on the work, in radians */
const elevation = degreesToRadians(7)
/** the share of the view’s height or width the turning frame takes at most */
const fill = 0.8
/** how far the work rises and sinks as it floats, see CellTurntable */
const bob = 0.02
const renderFrameDefaults = parseArgs({
  options: renderFrameOptions,
  args: [],
}).values
export type RenderFrameOptions = LooseOptions<RenderFrameValues>
type RenderFrameValues = GalleryValues & typeof renderFrameDefaults

const positiveNumber = (value: string, name: string) => {
  const [number] = parseNumbers(value, name, [1])
  if (number <= 0) {
    throw new Error(`--${name} must be positive.`)
  }
  return number
}
const looking = (eye: Vec3, target: Vec3, fov: number): Partial<CameraView> => {
  const direction = vec3.sub(vec3.create(), target, eye)
  const length = vec3.length(direction)
  return {
    position: eye,
    rotation: [Math.asin(direction[1] / length), Math.atan2(-direction[0], -direction[2]), 0],
    fov,
  }
}
/** The camera before the turning work, looking down on it a little, as near as it can stand with the whole frame in view at every angle, at the vertical field of view `fov` and the width per height `aspect`. */
export const turntableCamera = ({center, facing, size: [width, height, depth]}: TurntablePose, fov: number, aspect: number) => {
  const radius = Math.hypot(width, depth) / 2
  const tangent = Math.tan(fov * Math.PI / 360) * fill
  // From the nearest the frame turns toward the camera.
  const distance = radius + Math.max((height / 2 + bob) / tangent, radius / (tangent * aspect))
  const across = Math.cos(elevation) * distance
  const eye: Vec3 = [center[0] + facing[0] * across, center[1] + Math.sin(elevation) * distance, center[2] + facing[2] * across]
  return looking(eye, center, fov)
}

/** The image file the artwork names, unless it names an artwork of the catalog by its id or an image by its URL; an error for anything else. */
const artworkFile = async (artwork: string) => {
  if (artworks.some(entry => entry.id === artwork)) {
    return
  }
  const file = resolve(artwork)
  if (await fs.stat(file).then(entry => entry.isFile(), () => false)) {
    return file
  }
  if (!URL.canParse(artwork)) {
    throw new Error(`--artwork must be an artwork id (${artworks.map(entry => entry.id).join(', ')}), an image file or an image URL, got “${artwork}”.`)
  }
}
const main = async (frame: string, options: RenderFrameValues) => {
  if (!frameIds.includes(frame as typeof frameIds[number])) {
    throw new Error(`Unknown frame “${frame}”. Frames: ${frameIds.join(', ')}`)
  }
  const ratio = options.ratio
  const area = options.area
  // The page reads them the same way.
  const turntableRequest = readTurntable(`http://localhost/?${new URLSearchParams({
    turntable: '',
    ...ratio === undefined ? {} : {turntable_ratio: ratio},
    ...area === undefined ? {} : {turntable_area: area},
  })}`)!
  if (ratio !== undefined && turntableRequest.aspect === undefined) {
    throw new Error(`--ratio expects a positive width:height like 3:2 or 3/2, or a positive number like 1.5, got “${ratio}”.`)
  }
  if (area !== undefined && turntableRequest.area === undefined) {
    throw new Error(`--area expects a positive number of square centimeters, got “${area}”.`)
  }
  const seconds = positiveNumber(options.seconds, 'seconds')
  const turns = parseNumbers(options.turns, 'turns', [1])[0]
  const fov = positiveNumber(options.fov, 'fov')
  if (fov >= 180) {
    throw new Error('--fov must be below 180 degrees.')
  }
  const settleFrames = resolveSettle(options['settle-frames'])
  const output = options['output-file'] === undefined ? join(frameRoot, `${frame}-${timestamp()}.webm`) : resolve(options['output-file'])
  const encoding = filmSettings(output, options)
  const {fps} = encoding
  const frameCount = Math.max(1, Math.round(seconds * fps))
  const artwork = typeof options.artwork === 'string' ? options.artwork : artworks[0].id
  const file = await artworkFile(artwork)
  await using served = file === undefined ? undefined : serveFile(file)
  const requestedWidth = typeof options.width === 'string' ? options.width : undefined
  const requestedHeight = typeof options.height === 'string' ? options.height : undefined
  const side = requestedWidth ?? requestedHeight ?? String(videoSize)
  const values: GalleryValues = {
    // Only the gallery’s own options, so that --ratio and --area stay the work’s.
    ...Object.fromEntries(Object.entries(options).filter(([key]) => key in frameGalleryOptions)),
    graphics: options.graphics,
    seed: options.seed,
    width: requestedWidth ?? side,
    height: requestedHeight ?? side,
    frame,
    turntable: served?.url ?? artwork,
    ...ratio === undefined ? {} : {turntable_ratio: ratio},
    ...area === undefined ? {} : {turntable_area: area},
  }
  const setup = await resolveGallerySetup(values, videoSize, 1)
  warnAboutDevServer(setup)
  if (setup.world !== 'sandbox' || readRoom(`?${setup.search}`) === 'studio') {
    throw new Error('The turntable stands in the Sandbox’s Cell, so --room may only name the Cell.')
  }
  const {width, height} = setup.viewport
  await using sink = new FrameSink({
    ...encoding,
    frameCount,
    height,
    width,
  })
  const take = new GalleryTake(setup, fps, frameCount)
  const settle = resolveSettle(options.settle)
  await using gallery = await openHeadlessGallery(setup, {
    cacheDir: 'node_modules/.vite-render-frame',
    initScripts: take.initScripts,
  })
  const {page} = gallery
  if (!await page.evaluate(() => Boolean(globalThis.slopGallery!.holdTurntable))) {
    throw new Error('This build has no turntable. Rebuild it from a version that includes scripts/renderFrame.ts.')
  }
  const hold = (angle: number) => page.evaluate((value: number) => globalThis.slopGallery!.holdTurntable!(value), angle)
  // The image sets the work’s aspect once it has loaded, unless --ratio gives one, and with it where the camera stands.
  const frameView = async () => {
    await hold(0)
    await waitForFrames(page, settle)
    await waitForLoadingItems(page)
    await waitForFrames(page, settle)
    const pose = await hold(0)
    const camera = turntableCamera(pose, fov, width / height)
    await page.evaluate((requested: Partial<CameraView>) => globalThis.slopGallery!.fly!(requested), camera)
    return pose
  }
  await frameView()
  // All of it loaded at the warmup scale; the film renders at the full size, after frames that build TRAA’s history there.
  const warmup = await endWarmup(page)
  if (warmup.warmed) {
    await waitForFrames(page, settle)
    await waitForLoadingItems(page)
  }
  const pose = await frameView()
  const audio = await take.record(page, sink, async index => {
    await page.evaluate(async (input: {
      angle: number
      delta: number
      seconds: number
    }) => {
      globalThis.slopGallery!.holdTurntable!(input.angle)
      await globalThis.virtualAudio?.advance(input.delta)
      globalThis.virtualClock!.animationSeconds = input.seconds
      globalThis.virtualClock!.step(input.delta)
    }, {
      angle: Math.PI * 2 * turns * index / frameCount,
      delta: 1 / fps,
      seconds: index / fps,
    })
    // Let TRAA converge on the turned work at the same moment.
    return settleFrames
  })
  return {
    ...await sink.finish(audio),
    pose,
  }
}

export default async function renderFrame(frame: string, overrides: RenderFrameOptions = {}) {
  return main(frame, {
    ...renderFrameDefaults,
    ...normalizeOptions<RenderFrameValues>(overrides, renderFrameOptions),
  })
}

if (import.meta.main) {
  const {positionals, values} = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      ...renderFrameOptions,
      help: {
        type: 'boolean',
        short: 'h',
      },
    },
  })
  if (values.help || positionals.length === 0) {
    console.log(help)
  } else {
    if (positionals.length > 1) {
      throw new Error(`Only one frame at a time, got ${positionals.join(', ')}.`)
    }
    const result = await main(positionals[0], values)
    const [frameWidth, frameHeight] = result.pose.size.map(meters => Math.round(meters * 100))
    reportFilm(result, `, the frame ${frameWidth}×${frameHeight} cm outside`)
  }
}
