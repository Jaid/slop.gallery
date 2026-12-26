import type {MomentRings} from '../../src/lib/gallery/fusion/portalRings.ts'
import type {PortalRing, RingInputs, RingWay} from '../../src/portal_rings/index.ts'

import {describe, expect, test} from 'bun:test'

import {lerp} from 'math'
import {uniform} from 'three/tsl'
import {Color} from 'three/webgpu'

import feel from '../../src/lib/gallery/fusion/feel.ts'
import {lastSignal} from '../../src/lib/gallery/fusion/lastSignal.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'
import {momentRings, portalRingIds, rolledRingId} from '../../src/lib/gallery/fusion/portalRings.ts'
import RingGrains from '../../src/lib/gallery/fusion/RingGrains.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import {tweenCurves} from '../../src/lib/tweens.ts'
import BlueFlagRing from '../../src/portal_rings/BlueFlagRing.ts'
import EmbersRing from '../../src/portal_rings/EmbersRing.ts'
import {noneRing, portalRings, ringChoices, shockwaveRing} from '../../src/portal_rings/index.ts'
import {readForcedPortalRings} from '../../src/portal_rings/lib/forcedPortalRings.ts'
import {ringMoments} from '../../src/portal_rings/moments.ts'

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
/** what a portal with the rings draws: its two quads and the grains of each ring once */
const partsWith = (rings: MomentRings) => {
  const distinct = new Set(Object.values(rings))
  return ['fusion-portal-disc', 'fusion-portal-glow', ...distinct.values().flatMap(ring => ring.grains.map(() => `fusion-portal-${ring.id}`))]
}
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
  test('the rings come in the order the seed rolls them in, Embers first, with none a choice but never a roll', () => {
    expect(ids).toEqual(['embers', 'shockwave', 'detonation', 'chiffon', 'meteor-shower', 'anvil', 'dispersion', 'cullinan', 'tesla', 'plasma', 'still-water', 'slingshot', 'necklace-nebula', 'procession', 'vortex-ring', 'eclipse', 'signal-loss', 'borealis', 'star-trails', 'murmuration', 'cosmic-web', 'blue-flag', 'pinwheel', 'sombrero', 'crystal-glass', 'crown', 'remnant', 'villarceau', 'contact', 'einstein-cross', 'filigree', 'jump', 'matrioshka'])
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
        const {cover, light} = glow && 'cover' in glow ? glow : {
          cover: undefined,
          light: glow,
        }
        expect(light?.isNode).toBe(true)
        expect(cover?.isNode ?? true).toBe(true)
      }
    }
  })
  test('a portal builds its glow with any of them at every moment, and with another one at each', () => {
    const casts = [...portalRings.map(everywhere), Object.fromEntries(ringMoments.map((moment, index) => [moment, portalRings[index]])) as MomentRings]
    for (const rings of casts) {
      const core = new PortalCore(rings)
      expect(core.children.map(child => child.name)).toEqual(partsWith(rings))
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
    const rings = {
      ...everywhere(noneRing),
      landing: portalRings[0],
    }
    const core = new PortalCore(rings)
    expect(core.children.map(child => child.name)).toEqual(partsWith(rings))
    core.dispose()
  })
  test('Last Signal needs only the two portal quads, leaves room for a living ring and resets on a rewind', () => {
    const core = new PortalCore(everywhere(shockwaveRing))
    const [disc, glow] = core.children
    const {crop, pulse, pulseLife, radius, signal} = core.uniforms
    const show = (age: number) => core.setDisc(0.4, lastSignal(fusionTiming.delivery + age * fusionTiming.vanish, 0, fusionTiming, 0.8))
    try {
      show(0.54)
      expect(core.children).toHaveLength(2)
      expect(disc.visible).toBe(false)
      expect(glow.visible).toBe(true)
      expect(signal.value.x).toBeCloseTo(0.54, 9)
      expect(crop.value.y).toBeLessThan(0.25)
      pulseLife.value = 2
      pulse.value = 0.8
      show(0.6)
      expect(crop.value.toArray()).toEqual([1, 1])
      pulse.value = 1.5
      show(1)
      expect(radius.value).toBe(0)
      expect(disc.visible).toBe(false)
      expect(glow.visible).toBe(true)
      pulse.value = 2
      show(1.5)
      expect(glow.visible).toBe(false)
      core.setDisc(0.5)
      expect(disc.visible && glow.visible).toBe(true)
      expect(signal.value.x).toBe(0)
      expect(radius.value).toBe(0.5)
    } finally {
      core.dispose()
    }
  })
  test('a portal builds the light of each of its rings once, however many moments draw it', () => {
    class CountedRing extends EmbersRing {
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
  test('a ring’s grains fly only while it draws the latest shockwave', () => {
    const embers = new EmbersRing
    const core = new PortalCore({
      ...everywhere(noneRing),
      landing: embers,
    })
    const {pulse, pulseLife, pulseMoment} = core.uniforms
    const flying = (moment: typeof ringMoments[number], age: number) => {
      pulseLife.value = embers.lifetime
      pulseMoment.value = ringMoments.indexOf(moment) + 1
      pulse.value = age
      core.setDisc(0.5)
      return core.children.filter(child => child instanceof RingGrains).map(grains => grains.count)
    }
    try {
      const counts = embers.grains.map(({count}) => count)
      expect(counts.length).toBeGreaterThan(0)
      expect(flying('landing', 0.3)).toEqual(counts)
      expect(flying('landing', embers.lifetime)).toEqual(counts.map(() => 2))
      expect(flying('brewing', 0.3)).toEqual(counts.map(() => 2))
    } finally {
      core.dispose()
    }
  })
  test('an eye masks both quads in their own coordinates, only once even when it blinks at several moments', () => {
    class CountedEye extends BlueFlagRing {
      readonly masks: Array<RingInputs> = []

      override mask(ringInputs: RingInputs) {
        this.masks.push(ringInputs)
        return super.mask(ringInputs)
      }
    }
    const eye = new CountedEye
    const core = new PortalCore({
      ...everywhere(shockwaveRing),
      landing: eye,
      brewing: eye,
    })
    try {
      expect(eye.masks).toHaveLength(2)
      const [disc, glow] = eye.masks
      expect(disc.rho).not.toBe(glow.rho)
      expect(disc.age).toBe(core.uniforms.pulse)
      expect(glow.age).toBe(disc.age)
      expect(glow.until).toBe(disc.until)
      expect(glow.life).toBe(disc.life)
    } finally {
      core.dispose()
    }
  })
})
describe('the ways of the portal rings', () => {
  /** radii a second a shockwave leaves the rim at by itself */
  const speed = 6
  const ages = [0, 0.02, 0.1, 0.25, 0.6, 1.2]
  /** a way of the ring’s own curve and pace from `start` to `end`, or of another curve */
  const wayOf = (ring: PortalRing, start: number, end: number, tween: Partial<Pick<RingWay, 'curve' | 'duration' | 'elasticness' | 'superellipse'>> = {}): RingWay => ({
    ...ring.ownWay(speed),
    start,
    end,
    ...tween,
  })
  test('a ring running its own way is drawn as by itself all along, its body where its own lies, as fast as its own way has it leave the rim', () => {
    for (const ring of ringChoices) {
      for (const pace of [3, 6, 9]) {
        const own = ring.ownWay(pace)
        expect([own.start, own.end, own.curve]).toEqual([1, 1 + ring.reach, ring.curve])
        for (const age of ages) {
          const {body, speed: running, zoom} = ring.travel(age, own)
          expect(running).toBeCloseTo(pace, 9)
          expect(zoom).toBeCloseTo(1, 12)
          expect(body).toBeCloseTo(1 + ring.reach * ring.progress(age, pace), 12)
        }
      }
      if (ring.runsOn) {
        continue
      }
      expect(ring.progress(0, speed)).toBe(0)
      expect(ring.progress(30, speed)).toBeCloseTo(1, 12)
      // It leaves the rim as fast as its pace has it, as its nodes run it.
      expect(ring.progress(1e-6, speed) * ring.reach / 1e-6).toBeCloseTo(speed * ring.pace, 3)
    }
  })
  test('its own way from s to s times one plus its reach draws it s times as big all along, its body s times as far out', () => {
    for (const ring of ringChoices) {
      for (const scale of [0.3, 0.8, 2, 4.15]) {
        for (const age of ages) {
          const {body, zoom} = ring.travel(age, wayOf(ring, scale, scale * (1 + ring.reach)))
          expect(zoom).toBeCloseTo(scale, 12)
          expect(body).toBeCloseTo(scale * (1 + ring.reach * ring.progress(age, speed)), 12)
        }
      }
    }
  })
  test('it runs its own way in as long as its way takes, 95% of the way there by then if it coasts, and through its reach by then if it runs on, as the Shockwave does', () => {
    for (const ring of ringChoices) {
      for (const duration of [0.1, 0.62, 3]) {
        const {speed: running} = ring.travel(0.2, wayOf(ring, 1, 2, {duration}))
        expect(running).toBeCloseTo(ring.speedFor(duration), 12)
        expect(ring.progress(duration, running)).toBeCloseTo(ring.runsOn ? 1 : 0.95, 12)
      }
    }
  })
  test('along every curve, its body leaves its start and comes to its end as its way takes, staying there, but coasting, 95% of the way there by then and creeping on, and the Shockwave running on past the end of a linear way', () => {
    for (const ring of [portalRings[0], shockwaveRing]) {
      for (const curve of tweenCurves) {
        for (const [start, end] of [[1, 3], [0, 5], [2, 1.2]]) {
          const way = wayOf(ring, start, end, {
            curve,
            duration: 0.5,
          })
          const at = (age: number) => ring.travel(age, way).body
          expect(at(0)).toBe(start)
          if (curve === 'coast') {
            expect(at(0.5)).toBeCloseTo(lerp(start, end, 0.95), 12)
            expect(at(5)).toBeCloseTo(end, 9)
          } else if (curve === 'linear' && ring.runsOn) {
            expect(at(0.5)).toBeCloseTo(end, 12)
            expect(at(1)).toBeCloseTo(end + (end - start), 12)
          } else {
            expect(at(0.5)).toBeCloseTo(end, 12)
            expect(at(0.9)).toBeCloseTo(end, 12)
          }
        }
      }
    }
  })
  test('only the link selects the radius reference, even for equal, nearby and inward endpoints', () => {
    for (const ring of ringChoices) {
      for (const [start, end] of [[1, 1], [1, 1.05], [0.5, 3], [1.3, 0.2]]) {
        const fixed = wayOf(ring, start, end, {
          curve: 'smooth',
          duration: 0.4,
        })
        const linked = {
          ...fixed,
          linked: true,
        }
        for (const age of ages) {
          const reference = ring.travel(age, fixed)
          for (const swell of [0, 0.2, 1, 1.64]) {
            expect(ring.travel(age, fixed, swell)).toEqual(reference)
            const following = ring.travel(age, linked, swell)
            expect(following.body).toBeCloseTo(reference.body * swell, 12)
            expect(following.zoom).toBeCloseTo(reference.zoom * swell, 12)
            expect(following.speed).toBe(reference.speed)
          }
        }
        expect(ring.travel(0, linked).body).toBe(start)
        expect(ring.travel(1, linked, 2).body).toBeCloseTo(end * 2, 12)
      }
    }
  })
  test('a ring leaving the portal’s middle starts as nothing there and grows out, drawn as much bigger as its way runs further than its own', () => {
    for (const ring of portalRings) {
      const zooms = ages.map(age => ring.travel(age, wayOf(ring, 0, 6)).zoom)
      expect(zooms[0]).toBe(0)
      expect(zooms.slice(1).every((zoom, index) => zoom > zooms[index])).toBe(true)
    }
  })
  test('every moment of the game draws one of the portal rings, none or the seed’s roll, and runs a way any ring can run: from and to radii of 0 or more over a while, along one of the tweens, as bright as nothing or more and living a while', () => {
    for (const moment of ringMoments) {
      const way = feel.rings[moment]
      expect([...choices, 'rolled']).toContain(way.design)
      expect(tweenCurves).toContain(way.curve)
      expect(Math.min(way.start, way.end)).toBeGreaterThanOrEqual(0)
      expect(way.duration).toBeGreaterThan(0)
      expect(Number.isFinite(way.superellipse)).toBe(true)
      expect(way.elasticness).toBeGreaterThanOrEqual(0)
      expect(way.strength).toBeGreaterThanOrEqual(0)
      expect(way.life).toBeGreaterThan(0)
      for (const ring of portalRings) {
        for (const age of ages) {
          const {body, speed: running, zoom} = ring.travel(age, way)
          expect([body, running, zoom].every(Number.isFinite)).toBe(true)
        }
      }
    }
  })
})
describe('the portal rings of a game', () => {
  test('the moments come in the order of the fusion: the emergence, the inhalation, the introduction, the catch, the landing, the brewing, the consumption, the climax and the vanish', () => {
    expect([...ringMoments]).toEqual(['emergence', 'inhalation', 'introduction', 'catch', 'landing', 'brewing', 'consumption', 'climax', 'vanish'])
  })
  test('every seed rolls a ring for a moment whose design has it rolled, the same every time, and between them the seeds roll every portal ring, fairly', () => {
    // Keep the sample per ring large as the catalog grows, leaving out seed 0, which never rolls.
    const expectedPerRing = 128
    const seeds = Array.from({length: ids.length * expectedPerRing}, (_, index) => index + 1)
    const rolled = seeds.map(seed => rolledRingId(seed, 'landing'))
    expect(rolled).toEqual(seeds.map(seed => rolledRingId(seed, 'landing')))
    const byRing = Map.groupBy(rolled, id => id)
    expect(byRing.keys().toArray().toSorted()).toEqual(ids.toSorted())
    for (const rolls of byRing.values()) {
      expect(rolls.length).toBeGreaterThan(expectedPerRing / 2)
      expect(rolls.length).toBeLessThan(expectedPerRing * 1.5)
    }
  })
  test('seed 0 rolls Embers, but the default designs draw the same rings in every environment', () => {
    expect(rolledRingId(0, 'landing')).toBe('embers')
    for (const seed of [0, 1, 2, 3, 4]) {
      expect(portalRingIds(seed, {})).toEqual({
        emergence: 'einstein-cross',
        inhalation: 'crown',
        introduction: 'none',
        catch: 'pinwheel',
        landing: 'blue-flag',
        brewing: 'shockwave',
        consumption: 'contact',
        climax: 'anvil',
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
    expect(readForcedPortalRings('http://localhost/?catch_ring=plasma&climax_ring=dispersion')).toEqual({
      catch: 'plasma',
      climax: 'dispersion',
    })
    expect(readForcedPortalRings('http://localhost/')).toEqual({})
    expect(readForcedPortalRings('http://localhost/?emergence_ring=signal-loss&inhalation_ring=slingshot&landing_ring=none&vanish_ring=still-water')).toEqual({
      emergence: 'signal-loss',
      inhalation: 'slingshot',
      landing: 'none',
      vanish: 'still-water',
    })
    expect(readQueryOverrides('http://localhost/?landing_ring=dispersion&brewing_ring=tesla&consumption_ring=vortex-ring')).toEqual({
      brewing_ring: 'tesla',
      consumption_ring: 'vortex-ring',
      landing_ring: 'dispersion',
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
        expect(portalRingIds(seed, {climax: 'dispersion'}).climax).toBe('dispersion')
      }
      expect(rolledRingId(0, 'brewing')).toBe('embers')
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
