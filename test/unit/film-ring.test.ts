import {expect, test} from 'bun:test'
import {tmpdir} from 'node:os'

import {join} from 'forward-slash-path'
import fs from 'fs-extra'
import {FrameSink} from 'media-encoding/film'

import {ringFilm} from '../../scripts/filmRing.ts'
import {ringScene} from '../../scripts/lib/ringSnapshot.ts'
import {portalRadius} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {tweenCurves} from '../../src/lib/tweens.ts'
import {portalRings, shockwaveRing} from '../../src/portal_rings/index.ts'
import {glowReach} from '../../src/portal_rings/lib/ringNodes.ts'

test('each film defaults to one life of its design, traveling from the rim along its own curve', () => {
  for (const design of portalRings) {
    const {frame, format, encoding} = ringFilm({ring: design.id})
    expect(format).toBe('jxl')
    expect(encoding.transparent).toBe(true)
    expect(encoding.output).toContain(`/out/ring/${design.id}-`)
    expect(encoding.width).toBe(2160)
    expect(encoding.height).toBe(2160)
    expect(encoding.fps).toBe(60)
    expect(encoding.frameCount).toBe(Math.round(design.lifetime * 60))
    expect(frame.scale).toBe(2)
    expect(frame.portalOpacity).toBe(1)
    expect(frame.strength).toBe(1)
    expect(frame.life).toBe(design.lifetime)
    expect(frame.way.start).toBe(1)
    expect(frame.way.end).toBe(1 + design.reach)
    expect(frame.way.duration).toBe(frame.life)
    expect(frame.way.curve).toBe(design.curve)
    expect(frame.widest).toBeCloseTo(1, 10)
  }
})
test('film scale follows the output size without changing the encoder, timing or framing', () => {
  const options = {
    ring: 'pinwheel',
    size: 720,
    'portal-opacity': 0.25,
    'output-file': 'saturn.avif',
  }
  const {frame, encoding} = ringFilm(options)
  expect(frame.size).toBe(720)
  expect(encoding.width).toBe(720)
  expect(encoding.height).toBe(720)
  for (const scale of [0.5, '1.5', 4]) {
    const scaled = ringFilm({
      ...options,
      scale,
    })
    expect(scaled.encoding).toEqual(encoding)
    expect(scaled.frame).toEqual({
      ...frame,
      scale: Number(scale),
    })
  }
  expect(ringFilm({
    ...options,
    size: 8192,
    scale: 1,
  }).frame.size).toBe(8192)
  expect(ringFilm({
    ...options,
    size: 4096,
    scale: 4,
  }).frame.scale).toBe(4)
  expect(() => ringFilm({
    ...options,
    size: 4098,
    scale: 4,
  })).toThrow('--scale')
})
test('the camera fits the widest sampled glow, even between endpoints, and does not follow the moving ring', () => {
  const design = portalRings.find(ring => ring.id === 'pinwheel')!
  for (const easing of tweenCurves) {
    const {frame, encoding} = ringFilm({
      ring: design.id,
      'start-radius': '0.5',
      'end-radius': '3',
      easing,
      duration: '0.5',
      elasticness: '0.75',
      superellipse: '-1',
      'portal-opacity': '0',
      strength: '2',
      lifetime: '2s',
      fps: '30',
    })
    expect(encoding.frameCount).toBe(60)
    expect(frame.way).toEqual({
      curve: easing,
      start: 0.5,
      end: 3,
      duration: 0.5,
      elasticness: 0.75,
      superellipse: -1,
      linked: false,
    })
    const {advance, camera, portal} = ringScene(frame)
    try {
      const {uniforms} = portal
      expect(portal.getObjectByName('fusion-portal-disc')!.visible).toBe(false)
      expect(uniforms.pulseStrength.value).toBe(2)
      expect(uniforms.pulseLife.value).toBe(2)
      const distance = camera.position.z
      let widest = 1
      for (let index = 0; index < encoding.frameCount; index++) {
        const age = index / encoding.fps
        advance(age)
        const {speed, zoom} = design.travel(age, frame.way)
        expect(uniforms.clock.value).toBe(age)
        expect(uniforms.pulse.value).toBe(age)
        expect(uniforms.shockwaveSpeed.value).toBe(speed)
        expect(uniforms.waveZoom.value).toBe(zoom)
        expect(camera.position.z).toBe(distance)
        widest = Math.max(widest, zoom)
      }
      expect(distance).toBeCloseTo(portalRadius * glowReach * widest, 10)
      if (easing === 'spring') {
        // It overshoots, so it is at its widest in between.
        const ends = [0, (encoding.frameCount - 1) / encoding.fps].map(age => design.travel(age, frame.way).zoom)
        expect(widest).toBeGreaterThan(Math.max(...ends))
      }
    } finally {
      portal.dispose()
    }
  }
})
test('the travel time, lifetime multiplier and playback rate are independent, including Shockwave’s linear run-on', () => {
  const {frame, encoding} = ringFilm({
    ring: 'shockwave',
    'start-radius': 0,
    'end-radius': 1,
    duration: '0.25s',
    lifetime: 2,
    fps: 24,
  })
  expect(frame.life).toBe(2 * shockwaveRing.lifetime)
  expect(encoding.frameCount).toBe(31)
  expect(shockwaveRing.travel(0.5, frame.way).body).toBe(2)
  const {advance, portal} = ringScene(frame)
  try {
    expect(portal.uniforms.pulseStrength.value).toBe(0)
    advance(0.5)
    expect(portal.uniforms.pulseStrength.value).toBe(1)
  } finally {
    portal.dispose()
  }
})
test('a contracting ring vanishes when it overshoots the center, without leaving a mask', () => {
  const {frame} = ringFilm({
    ring: 'blue-flag',
    'start-radius': 2,
    'end-radius': 0,
    easing: 'pop',
    duration: 1,
  })
  const {advance, portal} = ringScene(frame)
  try {
    expect(portal.uniforms.pulseMoment.value).toBe(1)
    advance(0.6)
    expect(portal.uniforms.waveZoom.value).toBe(0)
    expect(portal.uniforms.pulseStrength.value).toBe(0)
    expect(portal.uniforms.pulseMoment.value).toBe(0)
  } finally {
    portal.dispose()
  }
})
test('an invalid film fails before starting Chrome or the encoder', () => {
  expect(() => ringFilm({ring: 'rolled'})).toThrow('Unknown ring')
  for (const [option, value] of Object.entries({
    'start-radius': -1,
    'end-radius': '',
    'portal-opacity': 1.1,
    strength: -1,
    lifetime: '0s',
    duration: 'bad',
    easing: 'sine',
    elasticness: 1.1,
    superellipse: -5,
    fps: Infinity,
    size: 511.5,
    scale: 0,
    crf: 64,
    'output-file': 'saturn.mp4',
  })) {
    expect(() => ringFilm({
      ring: 'pinwheel',
      [option]: value,
    })).toThrow(`--${option}`)
  }
})
test('only AV1 needs even film dimensions and unsupported formats are rejected before capture', () => {
  expect(ringFilm({
    ring: 'dispersion',
    size: 511,
  }).encoding.width).toBe(511)
  for (const extension of ['avif', 'webm']) {
    expect(() => ringFilm({
      ring: 'dispersion',
      size: 511,
      'output-file': `ring.${extension}`,
    })).toThrow('--size')
  }
  for (const extension of ['mkv', 'png']) {
    expect(() => ringFilm({
      ring: 'dispersion',
      'output-file': `ring.${extension}`,
    })).toThrow('--output-file')
  }
})
const alphas = [0, 128, 255, 0, 192]
const frames = alphas.map(alpha => Buffer.alloc(64 * 64 * 4, Buffer.from([60, 80, 240, alpha])))
async function encode(output: string) {
  const {encoding} = ringFilm({
    ring: 'dispersion',
    size: 64,
    fps: 5,
    lifetime: '1s',
    'output-file': output,
  })
  await using sink = new FrameSink(encoding)
  for (const rgba of frames) {
    await sink.write(rgba)
  }
  await sink.finish()
}
test.skipIf(!Bun.which('ffmpeg') || !Bun.which('cjxl') || !Bun.which('djxl'))('the default film format preserves every RGBA byte, including colors hidden by zero alpha', async () => {
  await using folder = await fs.promises.mkdtempDisposable(join(tmpdir(), 'film-ring-'))
  const output = join(folder.path, 'ring.jxl')
  await encode(output)
  const pixels = await Bun.$`djxl ${output} - --quiet --output_format apng --bits_per_sample=8 | ffmpeg -v error -i - -fps_mode passthrough -pix_fmt rgba -f rawvideo -`.arrayBuffer()
  expect(Buffer.from(pixels).equals(Buffer.concat(frames))).toBe(true)
})
test.skipIf(!Bun.which('ffmpeg') || !Bun.which('ffprobe'))('AVIF retains changing alpha while AV1/WebM composites straight RGBA over black', async () => {
  await using folder = await fs.promises.mkdtempDisposable(join(tmpdir(), 'film-ring-'))
  for (const format of ['avif', 'webm']) {
    const output = join(folder.path, `ring.${format}`)
    await encode(output)
    // FFmpeg can also expose the AVIF cover and its mask. Only decode the animated streams.
    const {streams} = await Bun.$`ffprobe -v error -count_frames -show_entries stream=index,codec_name,pix_fmt,nb_read_frames -of json ${output}`.json() as {streams: Array<{
      codec_name: string
      index: number
      nb_read_frames: string
      pix_fmt: string
    }>}
    expect(streams.every(stream => stream.codec_name === 'av1')).toBe(true)
    const animated = streams.filter(stream => Number(stream.nb_read_frames) === frames.length)
    expect(animated.map(stream => stream.pix_fmt)).toEqual(format === 'avif' ? ['yuv420p', 'gray'] : ['yuv420p'])
    const selection = format === 'avif' ? ['-map', `0:${animated[1].index}`, '-pix_fmt', 'gray'] : ['-pix_fmt', 'rgb24']
    const pixels = new Uint8Array(await Bun.$`ffmpeg -v error -i ${output} ${selection} -fps_mode passthrough -f rawvideo -`.arrayBuffer())
    const stride = format === 'avif' ? 1 : 3
    expect(pixels.byteLength).toBe(64 * 64 * stride * alphas.length)
    for (const [index, alpha] of alphas.entries()) {
      const sample = index * 64 * 64 * stride
      const expected = format === 'avif' ? [alpha] : [60, 80, 240].map(channel => channel * alpha / 255)
      for (const [channel, value] of expected.entries()) {
        expect(Math.abs(pixels[sample + channel] - value)).toBeLessThanOrEqual(format === 'avif' ? 2 : 5)
      }
    }
  }
})
