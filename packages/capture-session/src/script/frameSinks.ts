import type {Subprocess} from 'bun'

import {extname} from 'node:path'

import getFree from 'get-free'
import {av1Preset, av1SvtParams, lossyJxlOptions, webmAlphaColorFilter, webmColorFilter} from 'media-encoding'

export const frameFormats = ['jxl', 'avif', 'webm', 'mkv', 'png'] as const
export type FrameFormat = typeof frameFormats[number]
/** sound to go with the frames: interleaved 32-bit float samples of every channel, frame by frame, like a `VirtualAudioRecording` */
export type AudioTrack = {
  channels: number
  sampleRate: number
  samples: Float32Array
}
export type FrameSinkOptions = {
  /** whether `finish` will be handed an {@link AudioTrack}: WebM and Matroska carry it as Opus, the other formats get an Opus file of their own beside them (see {@link audioSidecar}) */
  audio?: boolean
  crf: number
  /** how much of AV1’s compression to trade for a faster decoder, from 0, none, to 2: SVT-AV1’s fast-decode level, and from 1 on four tiles, which a decoder’s threads take on side by side; none by default */
  fastDecode?: number
  fps: number
  frameCount: number
  height: number
  jxlDistance: number
  /** at most how many frames AV1 runs from one keyframe to the next, so a player seeking anywhere decodes no more than that; the encoder’s own, about 5 s, by default */
  keyframeInterval?: number
  output: string
  /** the SVT-AV1 preset, lower compresses better and encodes slower; {@link av1Preset} by default */
  preset?: number
  /** the size of the incoming frames when it differs from the output’s, like a canvas rendered at a higher scale; they get downsampled */
  source?: {
    height: number
    width: number
  }
  width: number
}
/** Receives tightly packed, top-to-bottom RGBA8 frames in order. */
export type FrameSink = {
  abort: () => void
  /** Ends the frames and writes everything out, with the sound if given. */
  finish: (audio?: AudioTrack) => Promise<void>
  write: (pixels: Uint8Array) => Promise<void>
}
export const frameFormat = (output: string) => {
  const format = extname(output).slice(1).toLowerCase()
  if (!frameFormats.includes(format as FrameFormat)) {
    throw new Error(`--output-file must end with one of: ${frameFormats.map(extension => `.${extension}`).join(', ')}.`)
  }
  return format as FrameFormat
}
/** whether the format holds sound along with its frames */
export const carriesAudio = (format: FrameFormat) => format === 'webm' || format === 'mkv'
export const validateFrameSize = (format: FrameFormat, width: number, height: number) => {
  if (['avif', 'mkv', 'webm'].includes(format) && (width % 2 || height % 2)) {
    throw new Error(`--width and --height need to be even for 4:2:0 .${format} output.`)
  }
}
/** where the sound of an output in a format that can’t hold it goes: an Opus file of the same name */
export const audioSidecar = (output: string) => `${output.slice(0, -extname(output).length)}.opus`
const rawInput = ({width, height, source}: Pick<FrameSinkOptions, 'height' | 'source' | 'width'>) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-video_size', `${source?.width ?? width}x${source?.height ?? height}`]
const rawAudioInput = ({channels, sampleRate}: AudioTrack) => ['-f', 'f32le', '-ar', String(sampleRate), '-ac', String(channels), '-i', '-']
// Opus always runs at 48 kHz.
const opusOutput = ['-c:a', 'libopus', '-b:a', '160000', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', '-ar', '48000']
// Lanczos in linear light, so thin highlights and bright edges keep their brightness instead of averaging darker in sRGB. The frames leave untagged like they came in, since cjxl rejects an APNG that carries the transfer tag.
const downsample = ({width, height, source}: FrameSinkOptions) => {
  if (!source || source.width === width && source.height === height) {
    return []
  }
  return [`zscale=tin=iec61966-2-1:t=linear,format=gbrpf32le,zscale=w=${width}:h=${height}:f=lanczos,zscale=tin=linear:t=iec61966-2-1,setparams=color_trc=unknown`]
}
const filters = (options: FrameSinkOptions, ...after: Array<string>) => {
  const chain = [...downsample(options), ...after]
  return chain.length ? ['-vf', chain.join(',')] : []
}
const ffmpeg = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
// SVT-AV1 prints its configuration banner regardless of ffmpeg’s log level.
const quietEnvironment = {
  ...process.env,
  SVT_LOG: '1',
}
const expectSuccess = async (process: Subprocess, name: string) => {
  const exitCode = await process.exited
  if (exitCode !== 0) {
    throw new Error(`${name} exited with code ${exitCode}.`)
  }
}
/** Runs ffmpeg with the track’s samples on stdin, which `args` read as the input `-` (see {@link rawAudioInput}). */
const encodeAudio = async (track: AudioTrack, args: Array<string>) => {
  const process = Bun.spawn([...ffmpeg, ...args], {
    stdin: new Uint8Array(track.samples.buffer, track.samples.byteOffset, track.samples.byteLength),
    stderr: 'inherit',
  })
  await expectSuccess(process, 'ffmpeg')
}
/** Writes the track to `output` as Opus. */
export const writeOpus = (track: AudioTrack, output: string) => encodeAudio(track, [...rawAudioInput(track), ...opusOutput, output])
const pipeSink = (processes: Array<[Subprocess<'pipe'>, string]>) => {
  const [[input]] = processes
  return {
    write: async (pixels: Uint8Array) => {
      await input.stdin.write(pixels)
      await input.stdin.flush()
    },
    finish: async () => {
      await input.stdin.end()
      await Promise.all(processes.map(([process, name]) => expectSuccess(process, name)))
    },
    abort: () => {
      for (const [process] of processes) {
        process.kill()
      }
    },
  }
}
/** A sink that writes its frames without sound and its sound, if it gets any, as an Opus file beside them. */
const withSidecar = (sink: ReturnType<typeof pipeSink>, {output}: FrameSinkOptions): FrameSink => ({
  ...sink,
  finish: async audio => {
    await sink.finish()
    if (audio) {
      await writeOpus(audio, audioSidecar(output))
    }
  },
})
/** Straight RGBA in, transparent animation out. AVIF carries a separate monochrome AV1 track; WebM and Matroska carry VP9 alpha in BlockAdditional. The regular SVT-AV1 path discards it. */
export const createTransparentFrameSink = (format: 'avif' | 'mkv' | 'webm', options: Pick<FrameSinkOptions, 'crf' | 'fps' | 'height' | 'output' | 'width'>) => {
  const {crf, fps, output} = options
  // The alpha plane is coverage, not RGB. Do not inherit the input’s identity matrix or convert its range.
  const split = `[0:v]split[color][mask];[color]${webmColorFilter}[picture];[mask]alphaextract,setparams=range=full:colorspace=unknown[alpha]`
  const codec = format === 'avif' ? ['-filter_complex', split, '-map', '[picture]', '-map', '[alpha]', '-c:v', 'libaom-av1', '-cpu-used', '6'] : ['-vf', webmAlphaColorFilter, '-c:v', 'libvpx-vp9', '-b:v', '0', '-speed', '4', '-tile-columns', '2']
  return pipeSink([[Bun.spawn([...ffmpeg, ...rawInput(options), '-framerate', String(fps), '-i', '-', ...codec, '-threads', '6', '-row-mt', '1', '-crf', String(crf), output], {
    stdin: 'pipe',
    stderr: 'inherit',
  }), 'ffmpeg']])
}
/** One AV1 stream; the filename selects ffmpeg’s WebM, Matroska or (infinitely looping) AVIF muxer. */
const encodeAv1 = (options: FrameSinkOptions, video: string) => {
  const {fastDecode = 0, keyframeInterval, preset = av1Preset} = options
  const gop = keyframeInterval === undefined ? [] : ['-g', String(keyframeInterval)]
  // two tile columns and two tile rows, log2 each
  const svtParams = fastDecode ? `${av1SvtParams}:fast-decode=${fastDecode}:tile-columns=1:tile-rows=1` : av1SvtParams
  return pipeSink([[Bun.spawn([...ffmpeg, ...rawInput(options), '-framerate', String(options.fps), '-i', '-', '-an', ...filters(options, webmColorFilter), '-c:v', 'libsvtav1', '-preset', String(preset), '-crf', String(options.crf), ...gop, '-svtav1-params', svtParams, '-pix_fmt', 'yuv420p', '-color_range', 'pc', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', video], {
    stdin: 'pipe',
    stderr: 'inherit',
    env: quietEnvironment,
  }), 'ffmpeg']])
}
/** WebM and Matroska mux the Opus track after recording. */
const av1Sink = (options: FrameSinkOptions): FrameSink => {
  const {output} = options
  const extension = extname(output)
  const video = options.audio ? `${output.slice(0, -extension.length)}.video${extension}` : output
  const sink = encodeAv1(options, video)
  return {
    ...sink,
    finish: async audio => {
      await sink.finish()
      if (video === output) {
        return
      }
      try {
        if (audio) {
          await encodeAudio(audio, ['-i', video, ...rawAudioInput(audio), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...opusOutput, output])
        } else {
          await Bun.write(output, Bun.file(video))
        }
      } finally {
        await Bun.file(video).delete()
      }
    },
    abort: () => {
      sink.abort()
      if (video !== output) {
        Bun.file(video).delete().catch(() => {})
      }
    },
  }
}
/** Animated JPEG XL through an APNG pipe, like the knot preview loops. */
const jxlSink = (options: FrameSinkOptions): FrameSink => {
  const {fps, frameCount} = options
  // libjxl needs millisecond frame timestamps. Quantized cumulative timestamps keep the total duration exact.
  const timing = `settb=1/1000,setpts=round(N*1000/${fps})`
  const finalDelay = (Math.round(frameCount * 1000 / fps) - Math.round((frameCount - 1) * 1000 / fps)) / 1000
  const apng = Bun.spawn([...ffmpeg, ...rawInput(options), '-framerate', String(fps), '-i', '-', ...filters(options, timing), '-enc_time_base', '1:1000', '-fps_mode', 'passthrough', '-c:v', 'apng', '-pix_fmt', 'rgb24', '-plays', '0', '-final_delay', String(finalDelay), '-f', 'apng', '-'], {
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'inherit',
  })
  const cjxl = Bun.spawn(['cjxl', '-', ...lossyJxlOptions(options.jxlDistance), options.output], {
    stdin: apng.stdout,
    stdout: 'ignore',
    stderr: 'pipe',
  })
  const sink = pipeSink([[apng, 'ffmpeg']])
  return withSidecar({
    ...sink,
    finish: async () => {
      await sink.finish()
      const exitCode = await cjxl.exited
      if (exitCode !== 0) {
        const stderr = new Response(cjxl.stderr)
        const details = await stderr.text()
        throw new Error(`cjxl exited with code ${exitCode}: ${details}`)
      }
    },
    abort: () => {
      sink.abort()
      cjxl.kill()
    },
  }, options)
}
/** One PNG per frame. Each takes the next free name after the given path: shot.png becomes shot_001.png, shot_002.png, … */
const pngSink = (options: FrameSinkOptions): FrameSink => {
  const base = options.output.slice(0, -'.png'.length)
  const pad = String(options.frameCount).length
  let current: Subprocess | undefined
  return withSidecar({
    write: async pixels => {
      const name = await getFree(base, async candidate => Bun.file(`${candidate}.png`).exists(), {
        consistent: true,
        pad,
      })
      current = Bun.spawn([...ffmpeg, ...rawInput(options), '-i', '-', ...filters(options), '-frames:v', '1', '-pix_fmt', 'rgb24', `${name}.png`], {
        stdin: pixels,
        stderr: 'inherit',
      })
      await expectSuccess(current, 'ffmpeg')
    },
    finish: async () => {},
    abort: () => current?.kill(),
  }, options)
}
export const createFrameSink = (format: FrameFormat, options: FrameSinkOptions): FrameSink => {
  switch (format) {
    case 'jxl': { return jxlSink(options) }
    case 'avif': { return withSidecar(encodeAv1(options, options.output), options) }
    case 'webm':
    case 'mkv': { return av1Sink(options) }
    case 'png': { return pngSink(options) }
  }
}
