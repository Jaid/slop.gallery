import {expect, test} from 'bun:test'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

import fs from 'fs-extra'

import {filmJxlEffort, filmSettings, frameFormat, frameFormats, FrameSink, validateFrameSize} from '../src/film/main.ts'

test('only the three film formats resolve and only AV1 needs even dimensions', () => {
  expect(frameFormats).toEqual(['jxl', 'avif', 'webm'])
  expect(filmJxlEffort).toBe(6)
  expect(frameFormat('test.animated.JXL')).toBe('jxl')
  expect(filmSettings('test.avif')).toMatchObject({
    crf: 40,
    preset: 3,
    fps: 60,
  })
  expect(filmSettings('test.webm')).toMatchObject({
    crf: 30,
    preset: 5,
    fps: 60,
  })
  expect(filmSettings('test.avif', {
    fps: '29.97',
    'keyframe-interval': '6',
    'fast-decode': 2,
    crf: 14,
    preset: 7,
  })).toMatchObject({
    fps: 29.97,
    keyframeInterval: 6,
    fastDecode: 2,
    crf: 14,
    preset: 7,
  })
  for (const name of ['test.mkv', 'test.png', 'test.mp4', 'test']) {
    expect(() => filmSettings(name)).toThrow('--output-file')
  }
  for (const [option, value] of Object.entries({
    fps: 241,
    crf: 0,
    'keyframe-interval': 0.1,
    'fast-decode': 3,
    preset: 14,
  })) {
    expect(() => filmSettings('test.avif', {[option]: value})).toThrow(`--${option}`)
  }
  expect(() => validateFrameSize('jxl', 101, 103)).not.toThrow()
  for (const format of ['webm', 'avif'] as const) {
    expect(() => validateFrameSize(format, 101, 102)).toThrow('even')
  }
})
test.skipIf(!Bun.which('ffmpeg') || !Bun.which('ffprobe'))('Opus travels inside WebM and beside an image without re-encoding the AV1 video', async () => {
  await using folder = await fs.promises.mkdtempDisposable(join(tmpdir(), 'film-sound-'))
  const track = {
    channels: 2,
    sampleRate: 48_000,
    samples: new Float32Array(2 * 4800),
  }
  for (const format of ['webm', 'avif']) {
    const output = join(folder.path, `clip.${format}`)
    await using sink = new FrameSink({
      ...filmSettings(output),
      width: 64,
      height: 64,
      frameCount: 6,
    })
    for (let index = 0; index < 6; index++) {
      await sink.write(Buffer.alloc(64 * 64 * 4, index * 36))
    }
    const {audio} = await sink.finish(track)
    expect(audio).toBe(format === 'webm' ? output : join(folder.path, 'clip.opus'))
    const {streams} = await Bun.$`ffprobe -v error -show_entries stream=codec_name -of json ${audio}`.json() as {streams: Array<{codec_name: string}>}
    expect(streams.map(stream => stream.codec_name)).toEqual(format === 'webm' ? ['av1', 'opus'] : ['opus'])
  }
})
test.skipIf(!Bun.which('ffmpeg'))('a failed take leaves the previous film in place and cleans up its temporary output', async () => {
  await using folder = await fs.promises.mkdtempDisposable(join(tmpdir(), 'film-incomplete-'))
  const output = join(folder.path, 'clip.webm')
  await Bun.write(output, 'previous film')
  {
    await using sink = new FrameSink({
      ...filmSettings(output),
      width: 64,
      height: 64,
      frameCount: 2,
    })
    await sink.write(new Uint8Array(64 * 64 * 4))
    expect(() => sink.setSource({
      width: 128,
      height: 128,
    })).toThrow('Canvas size changed')
    await expect(sink.finish()).rejects.toThrow('Expected 2 frames')
  }
  expect(await Bun.file(output).text()).toBe('previous film')
  expect(await fs.readdir(folder.path)).toEqual(['clip.webm'])
})
test.skipIf(!Bun.which('ffmpeg') || !Bun.which('ffprobe'))('native encoding produces 120-frame, two-second AV1/WebM', async () => {
  await using folder = await fs.promises.mkdtempDisposable(join(tmpdir(), 'film-webm-'))
  const output = join(folder.path, 'video.webm')
  await using sink = new FrameSink({
    ...filmSettings(output),
    width: 64,
    height: 64,
    frameCount: 120,
  })
  sink.setSource({
    width: 128,
    height: 128,
  })
  for (let index = 0; index < 120; index++) {
    await sink.write(Buffer.alloc(128 * 128 * 4, Buffer.from([index * 2, 60, 120, 255])))
  }
  await sink.finish()
  const info = JSON.parse(await Bun.$`ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=codec_name,width,height,color_range,color_space,color_primaries,color_transfer,pix_fmt,nb_read_frames,r_frame_rate -show_entries format=duration -of json ${output}`.text()) as {
    format: {duration: string}
    streams: Array<{
      codec_name: string
      color_primaries: string
      color_range: string
      color_space: string
      color_transfer: string
      height: number
      nb_read_frames: string
      pix_fmt: string
      r_frame_rate: string
      width: number
    }>
  }
  expect(info.streams).toEqual([{
    codec_name: 'av1',
    color_range: 'pc',
    color_space: 'bt709',
    color_primaries: 'bt709',
    color_transfer: 'iec61966-2-1',
    pix_fmt: 'yuv420p',
    width: 64,
    height: 64,
    nb_read_frames: '120',
    r_frame_rate: '60/1',
  }])
  expect(Number(info.format.duration)).toBe(2)
  // Container-only tags can hide different metadata in the AV1 bitstream.
  const frames = JSON.parse(await Bun.$`ffprobe -v error -select_streams v:0 -read_intervals %+#1 -show_entries frame=color_range,color_space,color_primaries,color_transfer -of json ${output}`.text()) as {frames: Array<Record<string, string>>}
  expect(frames.frames).toEqual([{
    color_range: 'pc',
    color_space: 'bt709',
    color_primaries: 'bt709',
    color_transfer: 'iec61966-2-1',
  }])
}, 30_000)
