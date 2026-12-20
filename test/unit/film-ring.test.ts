import {expect, test} from 'bun:test'
import {tmpdir} from 'node:os'

import {createTransparentFrameSink} from 'capture-session/script'
import {join} from 'forward-slash-path'
import fs from 'fs-extra'

import {ringFilm} from '../../scripts/filmRing.ts'
import {ringScene} from '../../scripts/lib/ringSnapshot.ts'
import {portalRadius} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {tweenCurves} from '../../src/lib/tweens.ts'
import {portalRings, shockwaveRing} from '../../src/portal_rings/index.ts'
import {glowReach} from '../../src/portal_rings/lib/ringNodes.ts'

test('each film defaults to one life of its design, traveling from the rim along its own curve', () => {
  for (const design of portalRings) {
    const {frame, format, encoding} = ringFilm({ring: design.id})
    expect(format).toBe('webm')
    expect(encoding.output).toContain(`/out/ring/${design.id}-`)
    expect(encoding.width).toBe(2160)
    expect(encoding.height).toBe(2160)
    expect(encoding.fps).toBe(60)
    expect(encoding.frameCount).toBe(Math.round(design.lifetime * 60))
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
test('the camera fits the widest sampled glow, even between endpoints, and does not follow the moving ring', () => {
  const design = portalRings.find(ring => ring.id === 'saturn')!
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
        expect(widest).toBeGreaterThan(3)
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
    ring: 'iris',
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
    size: 511,
    crf: 64,
    'output-file': 'saturn.mp4',
  })) {
    expect(() => ringFilm({
      ring: 'saturn',
      [option]: value,
    })).toThrow(`--${option}`)
  }
})
test('all three film containers retain changing alpha, including fully transparent frames', async () => {
  await using folder = await fs.promises.mkdtempDisposable(join(tmpdir(), 'film-ring-'))
  const alphas = [0, 128, 255, 0, 192]
  for (const extension of ['avif', 'mkv', 'webm']) {
    const {encoding, format} = ringFilm({
      ring: 'prism',
      size: 64,
      fps: 5,
      'output-file': join(folder.path, `ring.${extension}`),
    })
    const {output, width, height} = encoding
    const sink = createTransparentFrameSink(format, encoding)
    try {
      for (const alpha of alphas) {
        const rgba = new Uint8Array(width * height * 4)
        for (let offset = 0; offset < rgba.length; offset += 4) {
          rgba.set([60, 80, 240, alpha], offset)
        }
        await sink.write(rgba)
      }
      await sink.finish()
    } catch (error) {
      sink.abort()
      throw error
    }
    // FFmpeg can expose the AVIF cover image and its alpha as two more streams. Only decode the animated mask.
    const {streams} = await Bun.$`ffprobe -v error -count_frames -show_entries stream=index,pix_fmt,nb_read_frames -of json ${output}`.json() as {streams: Array<{
      index: number
      nb_read_frames: string
      pix_fmt: string
    }>}
    const animated = streams.filter(stream => Number(stream.nb_read_frames) === alphas.length)
    expect(animated.map(stream => stream.pix_fmt)).toEqual(format === 'avif' ? ['yuv420p', 'gray'] : ['yuv420p'])
    const input = format === 'avif' ? ['-i', output, '-map', `0:${animated[1].index}`] : ['-c:v', 'libvpx-vp9', '-i', output, '-vf', 'alphaextract']
    const pixels = new Uint8Array(await Bun.$`ffmpeg -v error ${input} -pix_fmt gray -f rawvideo -`.arrayBuffer())
    expect(pixels.byteLength).toBe(width * height * alphas.length)
    for (const [index, alpha] of alphas.entries()) {
      expect(Math.abs(pixels[index * width * height] - alpha)).toBeLessThanOrEqual(2)
    }
  }
})
