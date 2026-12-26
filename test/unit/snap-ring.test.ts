import {expect, test} from 'bun:test'

import {ringScene} from '../../scripts/lib/ringSnapshot.ts'
import {ringFrame} from '../../scripts/snapRing.ts'
import {portalRadius} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {portalPalette} from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {portalRings, shockwaveRing} from '../../src/portal_rings/index.ts'
import {glowReach} from '../../src/portal_rings/lib/ringNodes.ts'

test('ring snapshots accept a fraction of the design’s life or an age in seconds', () => {
  const age = (lifetime?: number | string) => ringFrame({
    ring: shockwaveRing.id,
    lifetime,
  }).age
  expect(age()).toBe(shockwaveRing.lifetime / 2)
  expect(age('0.25')).toBe(shockwaveRing.lifetime / 4)
  expect(age('0.25s')).toBe(0.25)
  expect(age(0)).toBe(0)
  expect(age(1)).toBe(shockwaveRing.lifetime)
})
test('snapshot size and scale change independently without moving the playhead', () => {
  const base = ringFrame({ring: 'pinwheel'})
  expect(base.size).toBe(2160)
  expect(base.scale).toBe(2)
  expect(ringFrame({
    ring: base.ring,
    size: '777',
  })).toEqual({
    ...base,
    size: 777,
  })
  for (const scale of [0.5, 1, '1.5', 4]) {
    expect(ringFrame({
      ring: base.ring,
      scale,
    })).toEqual({
      ...base,
      scale: Number(scale),
    })
  }
})
test('portal visibility and ring strength are independent, with unchanged framing', () => {
  const base = ringFrame({ring: 'pinwheel'})
  expect(base.portalOpacity).toBe(1)
  expect(base.strength).toBe(1)
  const full = ringScene(base)
  const solo = ringScene(ringFrame({
    ring: base.ring,
    'portal-opacity': '0',
    strength: '2.5',
  }))
  try {
    expect(solo.camera.position.z).toBe(full.camera.position.z)
    expect(full.portal.getObjectByName('fusion-portal-disc')!.visible).toBe(true)
    expect(solo.portal.getObjectByName('fusion-portal-disc')!.visible).toBe(false)
    expect(solo.portal.getObjectByName('fusion-portal-glow')!.visible).toBe(true)
    expect(solo.portal.uniforms.energy.value).toBe(0)
    expect(solo.portal.uniforms.pulseStrength.value).toBe(2.5)
    expect(solo.portal.uniforms.waveZoom.value).toBe(full.portal.uniforms.waveZoom.value)
  } finally {
    full.portal.dispose()
    solo.portal.dispose()
  }
})
test('a ring at zero strength casts no light and does not mask the fading portal', () => {
  const frame = ringFrame({
    ring: 'blue-flag',
    lifetime: 0.96,
    'portal-opacity': '0.25',
    strength: 0,
  })
  expect(frame.portalOpacity).toBe(0.25)
  const {portal} = ringScene(frame)
  try {
    expect(portal.uniforms.pulseStrength.value).toBe(0)
    expect(portal.uniforms.pulseMoment.value).toBe(0)
    expect(portal.uniforms.energy.value).toBe(1)
  } finally {
    portal.dispose()
  }
})
test('invalid ring snapshots fail before launching a browser', () => {
  expect(() => ringFrame({ring: 'rolled'})).toThrow('Unknown ring')
  const ring = shockwaveRing.id
  for (const lifetime of ['', 's', -0.01, 1.01, '0.7s', '0.1ms', Number.NaN]) {
    expect(() => ringFrame({
      ring,
      lifetime,
    })).toThrow('--lifetime')
  }
  for (const opacity of ['', -0.01, '1.01', 'bad', Infinity]) {
    expect(() => ringFrame({
      ring,
      'portal-opacity': opacity,
    })).toThrow('--portal-opacity')
  }
  for (const strength of [' ', -1, 'bad', Infinity]) {
    expect(() => ringFrame({
      ring,
      strength,
    })).toThrow('--strength')
  }
  for (const scale of ['', 'bad', -1, 0, 0.0001, 8, Infinity, Number.NaN]) {
    expect(() => ringFrame({
      ring,
      scale,
    })).toThrow('--scale')
  }
  for (const radius of [0, -1, '2m', Infinity]) {
    expect(() => ringFrame({
      ring,
      radius,
    })).toThrow('--radius')
  }
})
test('each design runs at its own age but sits at the requested radius around the bare portal, with its full glow in frame', () => {
  for (const ring of portalRings) {
    const frame = ringFrame({
      ring: ring.id,
      lifetime: 0.4,
      radius: '2.7',
    })
    const {camera, portal, scene} = ringScene(frame)
    try {
      expect(scene.children).toHaveLength(1)
      expect(portal.children.map(child => child.name)).toEqual(['fusion-portal-disc', 'fusion-portal-glow', ...ring.grains.map(() => `fusion-portal-${ring.id}`)])
      const {uniforms} = portal
      expect(uniforms.core.value.getHex()).toBe(portalPalette.core)
      expect(uniforms.swirl.value.getHex()).toBe(portalPalette.swirl)
      expect(uniforms.rim.value.getHex()).toBe(portalPalette.rim)
      expect(uniforms.clarity.value).toBe(0)
      expect(uniforms.lens.value).toBe(0)
      expect(uniforms.radius.value).toBe(portalRadius)
      expect(uniforms.pulseLife.value).toBe(ring.lifetime)
      expect(uniforms.pulse.value).toBeCloseTo(ring.lifetime * 0.4)
      const progress = ring.progress(uniforms.pulse.value, uniforms.shockwaveSpeed.value)
      const unit = uniforms.waveRadius.value * uniforms.waveZoom.value
      expect(unit * (1 + ring.reach * progress)).toBeCloseTo(2.7 * portalRadius, 10)
      expect(camera.position.z * Math.tan(camera.fov * Math.PI / 360)).toBeCloseTo(glowReach * Math.max(portalRadius, unit), 10)
    } finally {
      portal.dispose()
    }
  }
})
