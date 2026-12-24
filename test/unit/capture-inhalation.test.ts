import {expect, test} from 'bun:test'

import {CustomBlending, OneFactor, SrcAlphaFactor, ZeroFactor} from 'three/webgpu'

import {inhalationAudio, inhalationFilm} from '../../scripts/filmInhalation.ts'
import {inhalationScene} from '../../scripts/lib/inhalationSnapshot.ts'
import snapInhalation, {inhalationFrame} from '../../scripts/snapInhalation.ts'
import {inhalationIds} from '../../src/inhalations/choice.ts'
import {inhalations} from '../../src/inhalations/index.ts'
import {springAge} from '../../src/inhalations/Wellspring.ts'
import {sampleRate, scoreWindow, soundFor} from '../../src/lib/audio/inhalation/choice.ts'
import {synthesize} from '../../src/lib/audio/inhalation/presets.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import {portalRadius} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {portalPalette} from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'

test('each design draws only its own stream and the bare ember at the snap', () => {
  const timing = fusionTimingFor(2)
  const {start, end} = scoreWindow(timing)
  const elapsed = (start + end) / 2
  const envelope = portalEnvelope(elapsed, undefined, undefined, timing, 0)
  for (const inhalation of inhalationIds) {
    const frame = inhalationFrame({inhalation})
    expect(frame.size).toBe(2160)
    expect(frame.scale).toBe(2)
    expect(frame.age).toBe(frame.life / 2)
    expect(frame.portalOpacity).toBe(1)
    expect(frame.strength).toBe(1)
    const {scene, stream, portal, dispose} = inhalationScene(frame)
    try {
      expect(scene.children.map(child => child.name)).toEqual([`fusion-portal-inhale-${inhalation}`, 'fusion-portal'])
      expect(stream).toBeInstanceOf(inhalations[inhalation])
      expect(stream.visible).toBe(true)
      expect(stream.scale.x).toBe(1)
      expect(stream.age.value).toBeCloseTo(inhalation === 'wellspring' ? springAge(0.5, feel.chargePower) : 0.5, 10)
      expect(stream.gain.value).toBeCloseTo(1 + 0.52 * envelope.charge!.heat, 10)
      expect(stream.radius.value).toBeCloseTo(portalRadius * feel.size * envelope.size, 10)
      const {uniforms} = portal!
      expect(uniforms.radius.value).toBe(stream.radius.value)
      expect(uniforms.swirl.value.getHex()).toBe(portalPalette.swirl)
      expect(uniforms.flash.value).toBeCloseTo(envelope.flash, 10)
      expect(uniforms.clock.value).toBeCloseTo(elapsed, 10)
      expect(uniforms.pulseStrength.value).toBe(0)
      expect(uniforms.clarity.value).toBe(0)
      expect(uniforms.lens.value).toBe(0)
      // Even the dark parts of the particle quads would otherwise write alpha.
      expect(stream.material.blending).toBe(CustomBlending)
      expect(stream.material.blendSrc).toBe(SrcAlphaFactor)
      expect(stream.material.blendSrcAlpha).toBe(ZeroFactor)
      expect(stream.material.blendDstAlpha).toBe(OneFactor)
    } finally {
      dispose()
    }
  }
})
test('0 opacity removes the entire portal without changing the intake, its live radius or the camera', () => {
  const options = {
    inhalation: 'astrolabe',
    lifetime: 0.42,
  }
  const regular = inhalationScene(inhalationFrame(options))
  const solo = inhalationScene(inhalationFrame({
    ...options,
    'portal-opacity': '0',
    strength: '2.5',
  }))
  const ember = inhalationScene(inhalationFrame({
    ...options,
    strength: 0,
  }))
  try {
    expect(solo.portal).toBeUndefined()
    expect(solo.scene.children).toHaveLength(1)
    expect(solo.stream.radius.value).toBe(regular.stream.radius.value)
    expect(solo.stream.age.value).toBe(regular.stream.age.value)
    expect(solo.stream.gain.value).toBeCloseTo(2.5 * regular.stream.gain.value, 10)
    expect(solo.camera.position).toEqual(regular.camera.position)
    expect(ember.stream.visible).toBe(false)
    expect(ember.portal!.uniforms.energy.value).toBe(regular.portal!.uniforms.energy.value)
  } finally {
    regular.dispose()
    solo.dispose()
    ember.dispose()
  }
})
test('the snapshot playhead and the complete film share the short and long fusion clocks', () => {
  for (const ingredients of [2, 3, 4]) {
    const options = {
      inhalation: 'slipstream',
      ingredients,
    }
    const {frame, encoding, format, volume} = inhalationFilm(options)
    expect(format).toBe('jxl')
    expect(encoding.transparent).toBe(true)
    expect(encoding.output).toContain('/out/inhalation/slipstream-')
    expect(encoding.output.endsWith('.animated.jxl')).toBe(true)
    expect(encoding.width).toBe(2160)
    expect(encoding.height).toBe(2160)
    expect(encoding.fps).toBe(60)
    expect(encoding.frameCount).toBe(ingredients === 3 ? 120 : 80)
    expect(volume).toBe(1)
    expect(inhalationFrame({
      ...options,
      lifetime: 0,
    })).toEqual(frame)
    expect(inhalationFrame({
      ...options,
      lifetime: '0.5s',
    }).age).toBe(0.5)
    expect(inhalationFrame({
      ...options,
      lifetime: '0.25',
    }).age).toBe(frame.life / 4)
    expect(inhalationFrame({
      ...options,
      lifetime: `${frame.life}s`,
    }).age).toBe(frame.life)
    const {stream, portal, camera, advance, dispose} = inhalationScene(frame)
    try {
      const position = camera.position.clone()
      expect(stream.visible).toBe(false)
      advance(frame.life * 0.42)
      const radius = stream.radius.value
      const phase = portal!.uniforms.phase.value
      expect(stream.visible).toBe(true)
      advance(frame.life * 0.5)
      expect(stream.radius.value).toBeGreaterThan(radius)
      advance(frame.life)
      expect(stream.visible).toBe(false)
      advance(frame.life * 0.42)
      expect(stream.radius.value).toBe(radius)
      expect(portal!.uniforms.phase.value).toBe(phase)
      expect(camera.position).toEqual(position)
    } finally {
      dispose()
    }
  }
})
test('retiming the whole motion keeps its stereo score aligned to the exact frame boundary', () => {
  const options = {
    inhalation: 'rupture',
    lifetime: '1.52s',
    fps: '24',
    'output-file': 'rupture.webm',
    size: '720',
    scale: '1.5',
    'portal-opacity': '0.25',
    audio: '50',
  }
  const film = inhalationFilm(options)
  expect(film.format).toBe('webm')
  expect(film.encoding.frameCount).toBe(36)
  expect(film.encoding.width).toBe(720)
  expect(film.frame.scale).toBe(1.5)
  expect(film.frame.portalOpacity).toBe(0.25)
  expect(film.frame.life).toBe(1.5)
  const snapshot = inhalationScene(inhalationFrame({
    inhalation: 'rupture',
    lifetime: 0.35,
  }))
  const take = inhalationScene(film.frame)
  try {
    take.advance(0.35 * film.frame.life)
    expect(take.stream.age.value).toBeCloseTo(snapshot.stream.age.value, 10)
    expect(take.portal!.uniforms.phase.value).toBeCloseTo(snapshot.portal!.uniforms.phase.value, 10)
  } finally {
    snapshot.dispose()
    take.dispose()
  }
  const track = inhalationAudio(film)!
  expect(track.channels).toBe(2)
  expect(track.sampleRate).toBe(sampleRate)
  const length = sampleRate * film.frame.life
  expect(track.samples.length).toBe(length * 2)
  const {left, right} = synthesize(soundFor.rupture, length)
  // It fades out with the film rather than ringing on.
  expect(left.length).toBeGreaterThan(length)
  expect(track.samples.subarray(-2).every(sample => sample === 0)).toBe(true)
  for (let index = 0; index < length - 0.14 * sampleRate; index += 431) {
    expect(track.samples[2 * index]).toBe(left[index] / 2)
    expect(track.samples[2 * index + 1]).toBe(right[index] / 2)
  }
  for (const audio of [false, 'false', 0]) {
    expect(inhalationAudio(inhalationFilm({
      ...options,
      audio,
    }))).toBeUndefined()
  }
  const long = inhalationFilm({
    ...options,
    lifetime: 1.5,
    'output-file': 'rupture.avif',
  })
  expect(long.format).toBe('avif')
  expect(long.frame.life).toBe(2)
})
test('invalid inhalation captures fail before opening a browser or recording sound', async () => {
  const inhalation = 'wellspring'
  for (const capture of [inhalationFrame, inhalationFilm]) {
    expect(() => capture({inhalation: 'rolled'})).toThrow('Unknown inhalation')
    for (const [option, value] of Object.entries({
      ingredients: 2.5,
      'portal-opacity': 1.1,
      strength: -1,
      scale: 0,
      size: 12.5,
      lifetime: 'bad',
    })) {
      expect(() => capture({
        inhalation,
        [option]: value,
      })).toThrow(`--${option}`)
    }
  }
  for (const lifetime of [1.01, '1.4s', -0.5]) {
    expect(() => inhalationFrame({
      inhalation,
      lifetime,
    })).toThrow('--lifetime')
  }
  for (const [option, value] of Object.entries({
    lifetime: '0.01s',
    fps: 0,
    audio: 101,
    'output-file': 'bad.mkv',
  })) {
    expect(() => inhalationFilm({
      inhalation,
      [option]: value,
    })).toThrow(`--${option}`)
  }
  expect(() => inhalationFilm({
    inhalation,
    size: 511,
    'output-file': 'odd.avif',
  })).toThrow('--size')
  await expect(snapInhalation({
    inhalation,
    'output-file': 'still.png',
  })).rejects.toThrow('--output-file')
})
