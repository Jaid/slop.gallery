import {expect, test} from 'bun:test'

import {CustomBlending, Mesh, MeshBasicNodeMaterial, OneFactor, Vector3, ZeroFactor} from 'three/webgpu'

import {trailFilm} from '../../scripts/filmTrail.ts'
import {trailAudio} from '../../scripts/lib/captureTrail.ts'
import {wall} from '../../scripts/lib/portalScene.ts'
import {trailScene} from '../../scripts/lib/trailSnapshot.ts'
import snapTrail, {trailFrame} from '../../scripts/snapTrail.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import {introSeconds, setsOff} from '../../src/lib/gallery/fusion/intro.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'
import {trailIds} from '../../src/lib/gallery/fusion/trails/choice.ts'
import {impression, penUp, trailWindow} from '../../src/lib/gallery/fusion/trails/Trace.ts'

test('every trail draws the two real strokes and only the bare portal, with additive light but no opaque quads', () => {
  for (const trail of trailIds) {
    const frame = trailFrame({trail})
    expect(frame.size).toBe(2160)
    expect(frame.scale).toBe(2)
    expect(frame.age).toBe(frame.life / 2)
    expect(frame.source).toBe('both')
    const {strokes, scene, portal, dispose} = trailScene(frame)
    try {
      expect(scene.children.map(child => child.name)).toEqual(['fusion-portal', `fusion-trail-${trail}`, `fusion-trail-${trail}`])
      expect(portal!.position.toArray()).toEqual(wall.center)
      expect(portal!.uniforms.pulseStrength.value).toBe(0)
      expect(portal!.uniforms.clarity.value).toBe(0)
      expect(portal!.uniforms.lens.value).toBe(0)
      const [work, orb] = strokes
      expect(orb.held.orbit.phase - work.held.orbit.phase).toBeCloseTo(Math.PI, 10)
      expect(work.held.volume.box.getCenter(new Vector3).z).toBeLessThan(0)
      expect(orb.held.volume.box.getCenter(new Vector3).length()).toBe(0)
      for (const {ink, held} of strokes) {
        expect(ink.visible).toBe(true)
        expect(ink.energy.value).toBeGreaterThan(0)
        expect(ink.children).toHaveLength(trail === 'gossamer' || trail === 'aurora' || trail === 'milky-way' ? 1 : 2)
        for (const mesh of ink.children) {
          if (!(mesh instanceof Mesh && mesh.material instanceof MeshBasicNodeMaterial)) {
            throw new TypeError('Expected a trail layer.')
          }
          expect(mesh.material.blending).toBe(CustomBlending)
          expect(mesh.material.blendSrcAlpha).toBe(ZeroFactor)
          expect(mesh.material.blendDstAlpha).toBe(OneFactor)
          // Glass is drawn over the room’s warp. The work follows the distortion when each mark was laid down.
          const warp = (mesh as Mesh).geometry.getAttribute('atBend')
          expect(Array.from({length: warp.count}, (_, index) => warp.getX(index)).some(twist => twist > 0)).toBe(!held.orbit.glass)
        }
      }
    } finally {
      dispose()
    }
  }
})
test('isolating either wake preserves its timing, marks, seeds and camera even when the portal is absent', () => {
  const trail = 'daybreak'
  const both = trailScene(trailFrame({trail}))
  try {
    for (const [index, source] of ['work', 'orb'].entries()) {
      const solo = trailScene(trailFrame({
        trail,
        source,
        'portal-opacity': 0,
        strength: '2.5',
      }))
      try {
        expect(solo.portal).toBeUndefined()
        expect(solo.scene.children).toHaveLength(1)
        expect(solo.strokes).toHaveLength(1)
        expect(solo.camera.position).toEqual(both.camera.position)
        expect(solo.camera.quaternion.toArray()).toEqual(both.camera.quaternion.toArray())
        const {ink, held} = solo.strokes[0]
        const reference = both.strokes[index].ink
        expect(held.orbit.index).toBe(index)
        expect(ink.clock.value).toBe(reference.clock.value)
        expect(ink.offset.value).toBe(reference.offset.value)
        expect(ink.energy.value).toBeCloseTo(reference.energy.value * 2.5, 10)
        for (const key of ['printCenter', 'printAxis', 'printSeed']) {
          const attribute = (mesh: Mesh) => mesh.geometry.getAttribute(key).array
          expect(attribute(ink.children[1] as Mesh)).toEqual(attribute(reference.children[1] as Mesh))
        }
      } finally {
        solo.dispose()
      }
    }
  } finally {
    both.dispose()
  }
})
/** from the ignition until the trails have dissolved that the ingredients drew on their way back into their orbit */
const frames = 150
test('the full lifetime covers the strain, the whirl, the way back into the orbit and the drying, even after a seek', () => {
  for (const ingredients of [2, 3, 4]) {
    const options = {
      trail: 'aurora',
      ingredients,
    }
    const {frame, encoding, volume} = trailFilm(options)
    expect(encoding.output).toContain('/out/trail/aurora-')
    expect(encoding.output.endsWith('.animated.jxl')).toBe(true)
    expect(encoding.transparent).toBe(true)
    expect(encoding.fps).toBe(60)
    expect(encoding.frameCount).toBe(frames)
    expect(volume).toBe(1)
    const timing = fusionTimingFor(ingredients)
    const {start, release, end} = trailWindow(timing)
    expect(start).toBe(introSeconds(timing.rhythm.ignition, timing))
    expect(release).toBe(penUp(timing))
    expect(end - release).toBeCloseTo(feel.trailDrying, 10)
    // A film is a whole number of frames long, and its clock keeps that pace.
    expect(frame.life).toBe(frames / 60)
    const pace = frame.life / (end - start)
    expect(trailFrame({
      ...options,
      lifetime: '1s',
    }).age).toBe(1)
    const {advance, strokes, camera, portal, dispose} = trailScene(frame)
    try {
      const position = camera.position.clone()
      const [first, second] = strokes.map(stroke => stroke.ink)
      expect(first.visible || second.visible).toBe(false)
      // While the ingredients still strain against their tethers, they leave no marks.
      const off = (introSeconds(setsOff(timing.rhythm), timing) - start) * pace
      advance(off * 0.9)
      expect(first.visible || second.visible).toBe(false)
      advance(off + 0.05)
      expect(first.visible && second.visible).toBe(true)
      advance((release - start) * pace)
      expect(first.dry.value).toBeCloseTo(0, 10)
      const phase = portal!.uniforms.phase.value
      advance((release - start + feel.trailDrying / 2) * pace)
      expect(first.dry.value).toBeCloseTo(0.5, 10)
      expect(second.dry.value).toBeCloseTo(0.5, 10)
      advance(frame.life + 1e-6)
      expect(first.visible || second.visible).toBe(false)
      advance((release - start) * pace)
      expect(first.energy.value).toBeCloseTo(impression(release, timing)!.energy, 10)
      expect(portal!.uniforms.phase.value).toBe(phase)
      expect(camera.position).toEqual(position)
    } finally {
      dispose()
    }
  }
})
test('custom films retime both clocks to whole frames without changing the trace', () => {
  const options = {
    trail: 'milky-way',
    ingredients: '3',
    'portal-opacity': '0.25',
    scale: '1.5',
    size: '720',
  }
  const film = trailFilm({
    ...options,
    lifetime: '2.01s',
    fps: '24',
    audio: '40',
    'output-file': 'test.webm',
  })
  expect(film.encoding.frameCount).toBe(48)
  expect(film.encoding.width).toBe(720)
  expect(film.frame.scale).toBe(1.5)
  expect(film.frame.portalOpacity).toBe(0.25)
  expect(film.frame.life).toBe(2)
  expect(film.volume).toBe(0.4)
  expect(trailAudio(film.frame, 0)).toBeUndefined()
  const longer = trailFilm({
    ...options,
    lifetime: 2,
    'output-file': 'test.avif',
    audio: false,
  })
  expect(longer.format).toBe('avif')
  expect(longer.encoding.frameCount).toBe(frames * 2)
  expect(longer.volume).toBe(0)
  const shot = trailScene(trailFrame({
    ...options,
    lifetime: 0.72,
  }))
  const take = trailScene(film.frame)
  try {
    take.advance(0.72 * film.frame.life)
    expect(take.strokes[0].ink.clock.value).toBeCloseTo(shot.strokes[0].ink.clock.value, 10)
    expect(take.strokes[0].ink.dry.value).toBeCloseTo(shot.strokes[0].ink.dry.value, 10)
    expect(take.portal!.uniforms.phase.value).toBeCloseTo(shot.portal!.uniforms.phase.value, 10)
  } finally {
    shot.dispose()
    take.dispose()
  }
})
test('invalid trail captures fail before opening Chrome', async () => {
  const trail = 'gossamer'
  for (const capture of [trailFilm, trailFrame]) {
    expect(() => capture({trail: 'rolled'})).toThrow('Unknown trail')
    for (const [key, value] of Object.entries({
      source: 'other',
      ingredients: 5,
      strength: -1,
      scale: 0,
      'portal-opacity': 2,
      lifetime: 'bad',
    })) {
      expect(() => capture({
        trail,
        [key]: value,
      })).toThrow(`--${key}`)
    }
  }
  expect(() => trailFrame({
    trail,
    lifetime: '5s',
  })).toThrow('--lifetime')
  expect(() => trailFilm({
    trail,
    lifetime: 0,
  })).toThrow('--lifetime')
  expect(() => trailFilm({
    trail,
    audio: 'loud',
  })).toThrow('--audio')
  expect(() => trailFilm({
    trail,
    'output-file': 'test.mkv',
  })).toThrow('--output-file')
  await expect(snapTrail({
    trail,
    'output-file': 'still.avif',
  })).rejects.toThrow('--output-file')
})
