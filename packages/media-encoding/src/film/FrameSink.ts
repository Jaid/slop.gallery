import type {filmSettings, FrameFormat} from './settings.ts'

import type {Subprocess} from 'bun'
import {dirname, extname, join} from 'node:path'

import fs from 'fs-extra'

import {av1ColorFilter, av1SvtParams} from '../av1.ts'
import {jxlBrotliEffort} from '../jxl.ts'
import {filmJxlEffort, frameFormat, validateFrameSize} from './settings.ts'

/** Interleaved float samples of every channel, like a VirtualAudioRecording. */
export type AudioTrack = {
  channels: number
  sampleRate: number
  samples: Float32Array
}
export type FrameSinkOptions = ReturnType<typeof filmSettings> & Size & {
  frameCount: number
  /** tightly packed, top-to-bottom RGBA8 by default, or one PNG per write */
  input?: 'png' | 'rgba'
  /** straight alpha to retain in animated images and composite over black in AV1 video */
  transparent?: boolean
}
export type FilmResult = Size & {
  /** where the sound went, if any */
  audio?: string
  format: FrameFormat
  fps: number
  frameCount: number
  output: string
}
type Size = {
  height: number
  width: number
}

// SVT-AV1 prints its banner regardless of FFmpeg’s log level.
const quietEnvironment = {
  ...process.env,
  SVT_LOG: '1',
}
const ffmpeg = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-xerror', '-y']
const expectSuccess = async (process: Subprocess, name: string) => {
  const exitCode = await process.exited
  if (exitCode !== 0) {
    throw new Error(`${name} exited with code ${exitCode}.`)
  }
}
/** Mux without re-encoding the AV1 video. Animated images get an Opus file beside them instead. */
async function encodeAudio({channels, sampleRate, samples}: AudioTrack, output: string, video?: string) {
  const input = video ? ['-i', video] : []
  const copy = video ? ['-map', '0:v', '-map', '1:a', '-c:v', 'copy'] : []
  const opus = ['-c:a', 'libopus', '-b:a', '160000', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', '-ar', '48000']
  const process = Bun.spawn([...ffmpeg, ...input, '-f', 'f32le', '-ar', String(sampleRate), '-ac', String(channels), '-i', '-', ...copy, ...opus, output], {
    stdin: new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength),
    stderr: 'inherit',
  })
  await expectSuccess(process, 'ffmpeg')
}
// Lanczos in linear light preserves bright edges. Untag the result again since cjxl rejects an APNG carrying the transfer tag.
function filters({format, width, height, transparent}: FrameSinkOptions, source: Size) {
  const chain: Array<string> = []
  if (transparent && format === 'webm') {
    // Players ignore alpha in AV1/WebM. Dropping it would turn the faintest glow into a solid color.
    chain.push('scale=alphablend=uniform_color', 'format=rgb24')
  }
  if (source.width !== width || source.height !== height) {
    const linear = transparent && format !== 'webm' ? 'gbrapf32le' : 'gbrpf32le'
    chain.push(`zscale=tin=iec61966-2-1:t=linear,format=${linear},zscale=w=${width}:h=${height}:f=lanczos,zscale=tin=linear:t=iec61966-2-1,setparams=color_trc=unknown`)
  }
  return chain
}
function av1Output(options: FrameSinkOptions, chain: Array<string>) {
  const {format, crf, fastDecode, keyframeInterval, preset, transparent} = options
  const gop = keyframeInterval === undefined ? [] : ['-g', String(keyframeInterval)]
  // Two tile columns and two tile rows, log2 each.
  const params = fastDecode ? `${av1SvtParams}:fast-decode=${fastDecode}:tile-columns=1:tile-rows=1` : av1SvtParams
  const color = ['-c:v:0', 'libsvtav1', '-preset', String(preset), '-crf:v:0', String(crf), '-svtav1-params', params, '-pix_fmt:v:0', 'yuv420p', '-color_range:v:0', 'pc', '-colorspace:v:0', 'bt709', '-color_primaries:v:0', 'bt709', '-color_trc:v:0', 'iec61966-2-1']
  const loop = format === 'avif' ? ['-loop', '0'] : []
  if (!transparent || format !== 'avif') {
    return ['-vf', [...chain, av1ColorFilter].join(','), ...color, ...gop, ...loop]
  }
  // SVT-AV1 only takes 4:2:0. Encode coverage as a separate full-range monochrome track, without an RGB matrix.
  const split = [...chain, 'format=rgba', 'split[color][mask]'].join(',')
  const graph = `${split};[color]${av1ColorFilter}[picture];[mask]alphaextract,setparams=range=full:colorspace=unknown[alpha]`
  const alpha = ['-c:v:1', 'libaom-av1', '-cpu-used', '6', '-threads:v:1', '6', '-row-mt', '1', '-crf:v:1', String(Math.min(crf, 20)), '-b:v:1', '0']
  return ['-filter_complex', graph, '-map', '[picture]', '-map', '[alpha]', ...color, ...alpha, ...gop, ...loop]
}
function apngOutput({fps, frameCount, transparent}: FrameSinkOptions, chain: Array<string>) {
  // libjxl needs millisecond timestamps. Round cumulative times, not individual durations, including the final frame.
  const timing = `settb=1/1000,setpts=round(N*1000/${fps})`
  const finalDelay = (Math.round(frameCount * 1000 / fps) - Math.round((frameCount - 1) * 1000 / fps)) / 1000
  return ['-vf', [...chain, timing].join(','), '-enc_time_base', '1:1000', '-fps_mode', 'passthrough', '-c:v', 'apng', '-pix_fmt', transparent ? 'rgba' : 'rgb24', '-compression_level', '1', '-pred', 'none', '-plays', '0', '-final_delay', String(finalDelay), '-f', 'apng', '-']
}

/** One ordered stream of frames. Use `await using` so a failed take releases both processes and leaves the previous film intact. */
export class FrameSink {
  readonly write = async (pixels: Uint8Array) => {
    this.#source ??= this.#options
    const source = this.#source
    if (this.#frames >= this.#options.frameCount || !pixels.byteLength || this.#options.input !== 'png' && pixels.byteLength !== source.width * source.height * 4) {
      throw new Error(`Unexpected frame ${this.#frames + 1} (${pixels.byteLength} bytes).`)
    }
    const input = this.#input ?? await this.start(source)
    await input.stdin.write(pixels)
    await input.stdin.flush()
    this.#frames++
  }
  #cjxl?: Subprocess
  #frames = 0
  #input?: Subprocess<'pipe'>
  readonly #options: FrameSinkOptions
  #scratch?: Awaited<ReturnType<typeof fs.promises.mkdtempDisposable>>
  #source?: Size

  constructor(options: FrameSinkOptions) {
    if (frameFormat(options.output) !== options.format) {
      throw new Error('The film format must match the output extension.')
    }
    validateFrameSize(options.format, options.width, options.height)
    if (!Number.isSafeInteger(options.frameCount) || options.frameCount < 1) {
      throw new RangeError('Film frame count must be a positive safe integer.')
    }
    this.#options = options
  }

  async finish(track?: AudioTrack): Promise<FilmResult> {
    const {format, fps, frameCount, height, output, width} = this.#options
    if (!this.#input || !this.#scratch || this.#frames !== frameCount) {
      throw new Error(`Expected ${frameCount} frames, received ${this.#frames}.`)
    }
    await this.#input.stdin.end()
    await expectSuccess(this.#input, 'ffmpeg')
    if (this.#cjxl) {
      await expectSuccess(this.#cjxl, 'cjxl')
    }
    const folder = this.#scratch.path
    let file = join(folder, `frames.${format}`)
    let audio: string | undefined
    if (track) {
      if (format === 'webm') {
        const muxed = join(folder, 'muxed.webm')
        await encodeAudio(track, muxed, file)
        file = muxed
        audio = output
      } else {
        audio = `${output.slice(0, -extname(output).length)}.opus`
        const sidecar = join(folder, 'sound.opus')
        await encodeAudio(track, sidecar)
        await fs.rename(sidecar, audio)
      }
    }
    await fs.rename(file, output)
    return {
      audio,
      format,
      fps,
      frameCount,
      height,
      output,
      width,
    }
  }

  /** The canvas size becomes known only after warmup. All takes must agree. */
  setSource({width, height}: Size) {
    const previous = this.#source
    if (previous && (previous.width !== width || previous.height !== height)) {
      throw new Error(`Canvas size changed between takes: ${previous.width}×${previous.height} → ${width}×${height}.`)
    }
    this.#source = {
      width,
      height,
    }
  }

  async [Symbol.asyncDispose]() {
    for (const process of [this.#input, this.#cjxl]) {
      if (process?.exitCode !== null) {
        continue
      }
      process.kill()
      await process.exited
    }
    await this.#scratch?.[Symbol.asyncDispose]()
  }

  private async start(source: Size) {
    const options = this.#options
    const {format, fps, output} = options
    await fs.ensureDir(dirname(output))
    this.#scratch = await fs.promises.mkdtempDisposable(join(dirname(output), '.film-'))
    const file = join(this.#scratch.path, `frames.${format}`)
    const input = options.input === 'png' ? ['-f', 'image2pipe', '-c:v', 'png'] : ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-video_size', `${source.width}x${source.height}`]
    const chain = filters(options, source)
    const args = format === 'jxl' ? apngOutput(options, chain) : [...av1Output(options, chain), file]
    const process = Bun.spawn([...ffmpeg, ...input, '-framerate', String(fps), '-i', '-', '-an', ...args], {
      stdin: 'pipe',
      stdout: 'pipe',
      stderr: 'inherit',
      env: quietEnvironment,
    })
    this.#input = process
    if (format === 'jxl') {
      this.#cjxl = Bun.spawn(['cjxl', '-', '--quiet', '--distance', '0', '--effort', String(filmJxlEffort), '--brotli_effort', String(jxlBrotliEffort), '--keep_invisible', '1', file], {
        stdin: process.stdout,
        stdout: 'ignore',
        stderr: 'inherit',
      })
    }
    return process
  }
}
