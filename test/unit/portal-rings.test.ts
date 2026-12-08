import type {MomentRings} from '../../src/lib/gallery/fusion/portalRings.ts'
import type {PortalRing, RingInputs} from '../../src/portal_rings/index.ts'

import {describe, expect, test} from 'bun:test'

import {uniform} from 'three/tsl'
import {Color} from 'three/webgpu'

import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'
import {landingRingId, momentRings, portalRingIds} from '../../src/lib/gallery/fusion/portalRings.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import {portalRings} from '../../src/portal_rings/index.ts'
import {readForcedPortalRings} from '../../src/portal_rings/lib/forcedPortalRings.ts'
import {ringMoments} from '../../src/portal_rings/moments.ts'
import SpeckleRing from '../../src/portal_rings/SpeckleRing.ts'

const ids = portalRings.map(ring => ring.id)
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
/** the ring at every moment */
const everywhere = (ring: PortalRing): MomentRings => ({
  introduction: ring,
  catch: ring,
  landing: ring,
  brewing: ring,
  climax: ring,
})
describe('portal rings', () => {
  test('every portal ring goes by an id of its own, which its class is named after, and tells its title and what it looks like', () => {
    const distinct = new Set(ids)
    expect(distinct.size).toBe(ids.length)
    for (const ring of portalRings) {
      expect(ring.constructor.name.toLowerCase()).toBe(`${ring.id.replaceAll('-', '')}ring`)
      expect(ring.title).toBeTruthy()
      expect(ring.description).toBeTruthy()
    }
  })
  test('Speckle comes first, then the shockwave, Braid, Shooting Stars, Prism and Energy', () => {
    expect(ids).toEqual(['speckle', 'shockwave', 'braid', 'shooting-stars', 'prism', 'energy'])
  })
  test('every portal ring has faded out within a turn of the images and within the lull, before the next shockwave of the images takes over', () => {
    for (const ring of portalRings) {
      expect(ring.lifetime).toBeGreaterThan(0.5)
      expect(ring.lifetime).toBeLessThan(fusionTiming.image)
      expect(ring.lifetime).toBeLessThan(fusionTiming.lull)
    }
  })
  test('every portal ring but the shockwave draws a glow of its own, and the shockwave leaves it to the glow’s own shockwave', () => {
    for (const ring of portalRings) {
      const glow = ring.glow(inputs())
      if (ring.id === 'shockwave') {
        expect(glow).toBeUndefined()
      } else {
        expect(glow?.isNode).toBe(true)
      }
    }
  })
  test('a portal builds its glow with any of them at every moment, and with another one at each', () => {
    const casts = [...portalRings.map(everywhere), Object.fromEntries(ringMoments.map((moment, index) => [moment, portalRings[index]])) as MomentRings]
    for (const rings of casts) {
      const core = new PortalCore(rings)
      expect(core.children.map(child => child.name)).toEqual(['fusion-portal-disc', 'fusion-portal-glow'])
      core.dispose()
    }
  })
  test('a portal builds the light of each of its rings once, however many moments draw it', () => {
    class CountedRing extends SpeckleRing {
      built = 0

      override glow(ringInputs: RingInputs) {
        this.built++
        return super.glow(ringInputs)
      }
    }
    const counted = new CountedRing
    const core = new PortalCore({
      ...everywhere(portalRings[1]),
      landing: counted,
      climax: counted,
    })
    expect(counted.built).toBe(1)
    core.dispose()
  })
})
describe('the portal rings of a game', () => {
  test('the moments come in the order of the fusion: the introduction, the catch, the landing, the brewing and the climax', () => {
    expect([...ringMoments]).toEqual(['introduction', 'catch', 'landing', 'brewing', 'climax'])
  })
  test('every seed rolls a landing ring, the same every time, and between them the seeds roll every portal ring, fairly', () => {
    const seeds = Array.from({length: 240}, (_, index) => index * 7919 + 1)
    const rolled = seeds.map<string>(seed => landingRingId(seed))
    expect(rolled).toEqual(seeds.map(seed => portalRingIds(seed, {}).landing))
    expect([...new Set(rolled)].toSorted()).toEqual(ids.toSorted())
    for (const id of ids) {
      expect(rolled.filter(roll => roll === id).length).toBeGreaterThan(seeds.length / ids.length / 2)
    }
  })
  test('seed 0 lands with Speckle, and every seed has the shockwave at every other moment', () => {
    expect(landingRingId(0)).toBe('speckle')
    for (const seed of [0, 1, 2, 3, 4]) {
      expect(portalRingIds(seed, {})).toEqual({
        introduction: 'shockwave',
        catch: 'shockwave',
        landing: landingRingId(seed),
        brewing: 'shockwave',
        climax: 'shockwave',
      })
    }
  })
  test('?landing_ring and its like have every portal draw one of them at their moment whatever the game has it draw there, and ignore anything else', () => {
    for (const moment of ringMoments) {
      for (const id of ids) {
        const forced = readForcedPortalRings(`http://localhost/?${moment}_ring=${id}`)
        expect(forced).toEqual({[moment]: id})
        for (const seed of [0, 1, 2, 3, 4]) {
          const drawn = portalRingIds(seed, forced)
          expect(drawn[moment]).toBe(id)
          expect(drawn).toEqual({
            ...portalRingIds(seed, {}),
            [moment]: id,
          })
        }
      }
      expect(readForcedPortalRings(`http://localhost/?${moment}_ring=fireworks`)).toEqual({})
    }
    expect(readForcedPortalRings('http://localhost/?catch_ring=braid&climax_ring=prism')).toEqual({
      catch: 'braid',
      climax: 'prism',
    })
    expect(readForcedPortalRings('http://localhost/')).toEqual({})
    expect(readQueryOverrides('http://localhost/?landing_ring=prism&brewing_ring=energy')).toEqual({
      brewing_ring: 'energy',
      landing_ring: 'prism',
    })
    expect(readQueryOverrides('http://localhost/?landing_ring=fireworks')).toBeUndefined()
  })
  test('the game draws the portal rings its seed has at their moments, and no other', () => {
    const drawn = portalRingIds(environmentSeed)
    for (const moment of ringMoments) {
      expect(momentRings[moment].id).toBe(drawn[moment])
    }
  })
})
