import type {MomentRings} from '../../src/lib/gallery/fusion/portalRings.ts'
import type {PortalRing, RingInputs} from '../../src/portal_rings/index.ts'

import {describe, expect, test} from 'bun:test'

import {uniform} from 'three/tsl'
import {Color} from 'three/webgpu'

import feel from '../../src/lib/gallery/fusion/feel.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'
import {momentRings, portalRingIds, rolledRingId} from '../../src/lib/gallery/fusion/portalRings.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import {noneRing, portalRings, ringChoices} from '../../src/portal_rings/index.ts'
import {readForcedPortalRings} from '../../src/portal_rings/lib/forcedPortalRings.ts'
import {ringMoments} from '../../src/portal_rings/moments.ts'
import SpeckleRing from '../../src/portal_rings/SpeckleRing.ts'

const ids = portalRings.map(ring => ring.id)
const choices = ringChoices.map(ring => ring.id)
const inputs = (): RingInputs => ({
  age: uniform(0.3),
  angle: uniform(1),
  clock: uniform(4.8),
  life: uniform(1.2),
  radius: uniform(0.5),
  rho: uniform(1.8),
  rim: uniform(new Color(1, 1, 0.9)),
  speed: uniform(5.1),
  strength: uniform(2),
  swirl: uniform(new Color(0.3, 0.5, 1)),
  until: uniform(1e4),
})
/** the ring at every moment */
const everywhere = (ring: PortalRing) => Object.fromEntries(ringMoments.map(moment => [moment, ring])) as MomentRings
describe('portal rings', () => {
  test('every portal ring, and none, goes by an id of its own, which its class is named after, and tells its title and what it looks like', () => {
    const distinct = new Set(choices)
    expect(distinct.size).toBe(choices.length)
    for (const ring of ringChoices) {
      expect(ring.constructor.name.toLowerCase()).toBe(`${ring.id.replaceAll('-', '')}ring`)
      expect(ring.title).toBeTruthy()
      expect(ring.description).toBeTruthy()
    }
  })
  test('Speckle comes first, then the shockwave, Braid, Shooting Stars, Prism, Energy, Ripples, Comets, Vapor, Eclipse, Glitch, Aurora, Fireflies and Neon, and none is none of them', () => {
    expect(ids).toEqual(['speckle', 'shockwave', 'braid', 'shooting-stars', 'prism', 'energy', 'ripples', 'comets', 'vapor', 'eclipse', 'glitch', 'aurora', 'fireflies', 'neon'])
    expect(choices).toEqual([...ids, 'none'])
  })
  test('every portal ring has faded out within a turn of the images and within the lull, before the next shockwave of the images takes over', () => {
    for (const ring of ringChoices) {
      expect(ring.lifetime).toBeGreaterThan(0.5)
      expect(ring.lifetime).toBeLessThan(fusionTiming.image)
      expect(ring.lifetime).toBeLessThan(fusionTiming.lull)
    }
  })
  test('every portal ring but the shockwave draws a glow of its own, and the shockwave leaves it to the glow’s own shockwave', () => {
    for (const ring of ringChoices) {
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
  test('none draws nothing in place of its moment’s shockwave for as long as the shockwave lasts, and a portal builds its glow with it at any moment', () => {
    const shockwave = portalRings.find(ring => ring.id === 'shockwave')!
    expect(noneRing.lifetime).toBe(shockwave.lifetime)
    const glow = noneRing.glow()
    expect(glow.isNode).toBe(true)
    expect(glow).toMatchObject({
      value: {
        x: 0,
        y: 0,
        z: 0,
      },
    })
    const core = new PortalCore({
      ...everywhere(noneRing),
      landing: portalRings[0],
    })
    expect(core.children.map(child => child.name)).toEqual(['fusion-portal-disc', 'fusion-portal-glow'])
    core.dispose()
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
  test('the moments come in the order of the fusion: the emergence, the inhalation, the introduction, the catch, the landing, the brewing, the consumption, the climax and the vanish', () => {
    expect([...ringMoments]).toEqual(['emergence', 'inhalation', 'introduction', 'catch', 'landing', 'brewing', 'consumption', 'climax', 'vanish'])
  })
  test('every seed rolls a ring for a moment whose design has it rolled, the same every time, and between them the seeds roll every portal ring, fairly', () => {
    const seeds = Array.from({length: 240}, (_, index) => index * 7919 + 1)
    const rolled = seeds.map<string>(seed => rolledRingId(seed, 'landing'))
    expect(rolled).toEqual(seeds.map(seed => rolledRingId(seed, 'landing')))
    expect([...new Set(rolled)].toSorted()).toEqual(ids.toSorted())
    for (const id of ids) {
      expect(rolled.filter(roll => roll === id).length).toBeGreaterThan(seeds.length / ids.length / 2)
    }
  })
  test('seed 0 rolls Speckle, and every seed draws the Comets at the emergence and the inhalation, Speckle at the landing, the Shockwave at the brewing and the climax, the Eclipse at the consumption and none at the introduction, the catch and the vanish', () => {
    expect(rolledRingId(0, 'landing')).toBe('speckle')
    for (const seed of [0, 1, 2, 3, 4]) {
      expect(portalRingIds(seed, {})).toEqual({
        emergence: 'comets',
        inhalation: 'comets',
        introduction: 'none',
        catch: 'none',
        landing: 'speckle',
        brewing: 'shockwave',
        consumption: 'eclipse',
        climax: 'shockwave',
        vanish: 'none',
      })
    }
  })
  test('?landing_ring and its like have every portal draw one of them, or none, at their moment whatever the game has it draw there, and ignore anything else', () => {
    for (const moment of ringMoments) {
      for (const id of choices) {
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
    expect(readForcedPortalRings('http://localhost/?emergence_ring=glitch&inhalation_ring=comets&landing_ring=none&vanish_ring=ripples')).toEqual({
      emergence: 'glitch',
      inhalation: 'comets',
      landing: 'none',
      vanish: 'ripples',
    })
    expect(readQueryOverrides('http://localhost/?landing_ring=prism&brewing_ring=energy&consumption_ring=vapor')).toEqual({
      brewing_ring: 'energy',
      consumption_ring: 'vapor',
      landing_ring: 'prism',
    })
    expect(readQueryOverrides('http://localhost/?landing_ring=fireworks')).toBeUndefined()
  })
  test('every moment draws the ring its design in the feel has, rolled by the seed if that says so, each moment its own and the default seed the first, and the query names others still', () => {
    const kept = structuredClone(feel.rings)
    try {
      feel.rings.climax.design = 'eclipse'
      feel.rings.landing.design = 'none'
      feel.rings.brewing.design = 'rolled'
      feel.rings.vanish.design = 'rolled'
      for (const seed of [0, 1, 2, 3, 4]) {
        expect(portalRingIds(seed, {})).toMatchObject({
          landing: 'none',
          brewing: rolledRingId(seed, 'brewing'),
          climax: 'eclipse',
          vanish: rolledRingId(seed, 'vanish'),
        })
        expect(portalRingIds(seed, {climax: 'prism'}).climax).toBe('prism')
      }
      expect(rolledRingId(0, 'brewing')).toBe('speckle')
      const seeds = Array.from({length: 60}, (_, index) => index * 7919 + 1)
      expect(seeds.some(seed => rolledRingId(seed, 'brewing') !== rolledRingId(seed, 'landing'))).toBe(true)
    } finally {
      feel.rings = kept
    }
  })
  test('the game draws the portal rings its seed has at their moments, and no other', () => {
    const drawn = portalRingIds(environmentSeed)
    for (const moment of ringMoments) {
      expect(momentRings[moment].id).toBe(drawn[moment])
    }
  })
})
