import type {RingInputs} from '../../src/landing_rings/index.ts'

import {describe, expect, test} from 'bun:test'

import {uniform} from 'three/tsl'
import {Color} from 'three/webgpu'

import {landingRings} from '../../src/landing_rings/index.ts'
import {readLandingRing} from '../../src/landing_rings/lib/forcedLandingRing.ts'
import {landingRing, landingRingId} from '../../src/lib/gallery/fusion/landingRing.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'

const ids = landingRings.map(ring => ring.id)
const inputs = (): RingInputs => ({
  age: uniform(0.3),
  angle: uniform(1),
  clock: uniform(4.8),
  radius: uniform(0.5),
  rho: uniform(1.8),
  rim: uniform(new Color(1, 1, 0.9)),
  speed: uniform(5.1),
  strength: uniform(2),
  swirl: uniform(new Color(0.3, 0.5, 1)),
})
describe('landing rings', () => {
  test('every landing ring goes by an id of its own, which its class is named after, and tells its title and what it looks like', () => {
    const distinct = new Set(ids)
    expect(distinct.size).toBe(ids.length)
    for (const ring of landingRings) {
      expect(ring.constructor.name.toLowerCase()).toBe(`${ring.id.replaceAll('-', '')}ring`)
      expect(ring.title).toBeTruthy()
      expect(ring.description).toBeTruthy()
    }
  })
  test('Speckle comes first, then the shockwave, Braid, Shooting Stars, Prism and Energy', () => {
    expect(ids).toEqual(['speckle', 'shockwave', 'braid', 'shooting-stars', 'prism', 'energy'])
  })
  test('every landing ring has faded out within the lull, before the first beat’s shockwave takes over', () => {
    for (const ring of landingRings) {
      expect(ring.lifetime).toBeGreaterThan(0.5)
      expect(ring.lifetime).toBeLessThan(fusionTiming.lull)
    }
  })
  test('every landing ring but the shockwave draws a glow of its own, and the shockwave leaves it to the glow’s own shockwave', () => {
    for (const ring of landingRings) {
      const glow = ring.glow(inputs())
      if (ring.id === 'shockwave') {
        expect(glow).toBeUndefined()
      } else {
        expect(glow?.isNode).toBe(true)
      }
    }
  })
  test('a portal builds its glow with any of them', () => {
    for (const ring of landingRings) {
      const core = new PortalCore(ring)
      expect(core.children.map(child => child.name)).toEqual(['fusion-portal-disc', 'fusion-portal-glow'])
      core.dispose()
    }
  })
})
describe('the landing ring of a game', () => {
  test('every seed rolls one, the same every time, and between them the seeds roll every landing ring, fairly', () => {
    const seeds = Array.from({length: 240}, (_, index) => index * 7919 + 1)
    const rolled = seeds.map<string>(seed => landingRingId(seed, ''))
    expect(rolled).toEqual(seeds.map(seed => landingRingId(seed, '')))
    expect([...new Set(rolled)].toSorted()).toEqual(ids.toSorted())
    for (const id of ids) {
      expect(rolled.filter(roll => roll === id).length).toBeGreaterThan(seeds.length / ids.length / 2)
    }
  })
  test('seed 0 takes Speckle, unless ?landing_ring asks for another', () => {
    expect(landingRingId(0, '')).toBe('speckle')
    for (const id of ids) {
      expect(landingRingId(0, id)).toBe(id)
    }
  })
  test('?landing_ring has every portal draw one of them whatever the seed rolls, and ignores anything else', () => {
    for (const id of ids) {
      expect(readLandingRing(`http://localhost/?landing_ring=${id}`)).toBe(id)
      for (const seed of [1, 2, 3, 4]) {
        expect(landingRingId(seed, id)).toBe(id)
      }
    }
    expect(readLandingRing('http://localhost/?landing_ring=fireworks')).toBe('')
    expect(readLandingRing('http://localhost/')).toBe('')
    expect(readQueryOverrides('http://localhost/?landing_ring=prism')).toEqual({landing_ring: 'prism'})
    expect(readQueryOverrides('http://localhost/?landing_ring=fireworks')).toBeUndefined()
  })
  test('the game draws the landing ring its seed rolled, and no other', () => {
    expect(landingRing.id).toBe(landingRingId(environmentSeed))
  })
})
