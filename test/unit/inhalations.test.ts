import {describe, expect, test} from 'bun:test'

import hsl from 'okhsl'
import {Color} from 'three/webgpu'

import Astrolabe from '../../src/inhalations/Astrolabe.ts'
import Aftermath from '../../src/inhalations/base/Aftermath.ts'
import {inhalationIds, rolledInhalation} from '../../src/inhalations/choice.ts'
import {inhalations} from '../../src/inhalations/index.ts'
import Wellspring, {springAge} from '../../src/inhalations/Wellspring.ts'
import {unpackOkhsl} from '../../src/lib/color.ts'
import {chargePeak, chargePinch} from '../../src/lib/gallery/fusion/charge.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import {implosion, introSeconds} from '../../src/lib/gallery/fusion/intro.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import PortalVisuals, {paletteOf, portalPalette} from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'

/** Whether the color has the hue, as closely as its 8-bit channels can tell. */
const hasHue = (color: Color, hue: number) => Math.abs(unpackOkhsl(color.getHex())[0] - hue) < 2
const frame = portalFrame({
  position: [1, 1.8, 2],
  rotation: Math.PI / 2,
}, {
  floor: 0,
  ceiling: 3.6,
  room: 2.4,
  sides: [2, 3],
})
describe('the environment’s inhalation', () => {
  test('the default picks Wellspring, while the other seeds roll any of them, each always the same', () => {
    expect(Object.keys(inhalations)).toEqual([...inhalationIds])
    expect(rolledInhalation(0)).toBe('wellspring')
    const rolled = Array.from({length: 128}, (_, index) => rolledInhalation(index + 1))
    expect(new Set(rolled)).toEqual(new Set(inhalationIds))
    expect(rolled.map((_, index) => rolledInhalation(index + 1))).toEqual(rolled)
  })
  test('a spare and a new portal warm just the chosen mesh unlit and take it to the wall with its own palette', () => {
    const spare = PortalVisuals.prepare()
    const fresh = new PortalVisuals
    try {
      expect(PortalVisuals.take()).toBe(spare)
      for (const [portal, source, hue] of [[spare, hsl.integer(25, 90, 45), 25], [fresh, undefined, 232]] as const) {
        const {inhalation} = portal
        expect(inhalation.design).toBe(rolledInhalation(environmentSeed))
        expect(inhalation.visible).toBe(true)
        expect(inhalation.gain.value).toBe(0)
        expect(inhalation.scale.x).toBe(0)
        const meshes: Array<string> = []
        portal.root.traverse(object => {
          if (object.name.startsWith('fusion-portal-inhale-')) {
            meshes.push(object.name)
          }
        })
        expect(meshes).toEqual([inhalation.name])
        portal.place(frame, source)
        // Even a later change to the disc’s palette must not repaint the inhalation.
        portal.paint(paletteOf(hsl.integer(156, 89, 75)))
        expect(inhalation.parent?.position.toArray()).toEqual(frame.center)
        expect(inhalation.scale.x).toBe(1)
        expect(hasHue(inhalation.tint.value, hue)).toBe(true)
        expect(hasHue(inhalation.rim.value, hue)).toBe(true)
      }
      expect(spare.inhalation).not.toBe(fresh.inhalation)
    } finally {
      spare.dispose()
      fresh.dispose()
    }
  })
  test('an overbright ink changes hue without changing its luminance or rebuilding its uniform', () => {
    class Dial extends Astrolabe {
      readonly highlight = this.ink(90, 76, 1.359956)
    }
    const dial = new Dial
    const {value} = dial.highlight
    try {
      for (const [source, hue] of [[portalPalette.swirl, 232], [hsl.integer(25, 90, 45), 25], [hsl.integer(27.6, 99, 38), 28], [hsl.integer(156, 89, 75), 156]] as const) {
        dial.paint(source)
        expect(dial.highlight.value).toBe(value)
        expect(0.2126 * value.r + 0.7152 * value.g + 0.0722 * value.b).toBeCloseTo(1.359956, 8)
        const shade = new Color(hsl.integer(hue, 90, 76))
        expect(value.g / value.r).toBeCloseTo(shade.g / shade.r, 8)
        expect(value.b / value.r).toBeCloseTo(shade.b / shade.r, 8)
      }
    } finally {
      dial.dispose()
    }
  })
  test('Wellspring draws two continuous strands and their spray from each of its eddies on the floor', () => {
    const springs = new Wellspring
    try {
      springs.place(frame)
      const depth = (springs as unknown as {depth: {value: number}}).depth.value
      expect(depth).toBeCloseTo(frame.center[1] - frame.floor, 12)
      springs.place({
        ...frame,
        floor: -0.4,
      })
      expect((springs as unknown as {depth: {value: number}}).depth.value).toBeCloseTo(frame.center[1] + 0.4, 12)
      const water = springs.geometry.getAttribute('water')
      const eddies = Array.from({length: springs.count}, (_, i) => i).filter(i => water.getX(i) === -1)
      expect(eddies.length).toBeGreaterThan(1)
      const perSpring = springs.count / eddies.length
      for (const [index, i] of eddies.entries()) {
        expect(i).toBe(index * perSpring)
        const strands = [[], []] as [Array<number>, Array<number>]
        for (let j = i + 1; j < i + perSpring; j++) {
          if (water.getX(j) === 1) {
            strands[water.getZ(j)].push(water.getY(j))
          }
        }
        for (const strand of strands) {
          expect(strand.length).toBeWithin(1, perSpring / 2)
          expect(strand).toEqual(strand.map((_, slice) => slice + 0.5))
        }
      }
    } finally {
      springs.dispose()
    }
  })
  test('the ember swells from where the story ends to where the aftermath begins', () => {
    for (const count of [2, 3, 4]) {
      const timing = fusionTimingFor(count)
      const size = (progress: number) => portalEnvelope(introSeconds(implosion + (timing.rhythm.beats[0] - implosion) * progress, timing), undefined, undefined, timing, count).size
      const way = Array.from({length: 9}, (_, step) => size(chargePinch + (chargePeak - chargePinch) * step / 8))
      expect(way).toEqual(way.toSorted((a, b) => a - b))
      expect(way[8]).toBeGreaterThan(way[0] * 4)
      expect(size(chargePinch - 0.05)).toBeGreaterThan(way[0])
      expect(size(chargePeak + 0.05)).toBeLessThan(way[8])
    }
  })
  test('only Wellspring keeps a pace of its own, which hits its marks on the squeeze, the snap and the rebound', () => {
    expect(springAge(chargePinch, 1)).toBeCloseTo(0.515, 3)
    expect(springAge(chargePeak, 1)).toBeCloseTo(0.757, 3)
    expect(springAge(0.69, 1)).toBeCloseTo(0.89, 3)
    for (const power of [0, 0.4, 1, 1.5]) {
      let previous = -1
      for (let step = 0; step <= 240; step++) {
        const progress = step / 240
        const age = springAge(progress, power)
        expect(age).toBeGreaterThan(previous)
        if (!power || progress <= 0.04 || progress === 1) {
          expect(age).toBe(progress)
        }
        previous = age
      }
    }
    const timing = fusionTimingFor(2)
    const elapsed = introSeconds((implosion + timing.rhythm.beats[0]) / 2, timing)
    for (const id of inhalationIds) {
      const Effect = inhalations[id]
      const layer = new Effect
      layer.update(elapsed, timing, 0.1, 1, 1)
      expect(layer.age.value).toBeCloseTo(id === 'wellspring' ? springAge(0.5, 1) : 0.5, 9)
      layer.dispose()
    }
  })
  test('what an inhalation leaves behind in a draw of its own goes along with it through every step of its life', () => {
    const timing = fusionTimingFor(2)
    const at = (progress: number) => introSeconds(implosion + (timing.rhythm.beats[0] - implosion) * progress, timing)
    const leaving = Object.values(inhalations).map(Effect => new Effect).filter(layer => layer.children.length > 0)
    expect(leaving.length).toBeGreaterThan(0)
    for (const layer of leaving) {
      expect(layer.children).toHaveLength(1)
      const [rest] = layer.children
      if (!(rest instanceof Aftermath)) {
        throw new TypeError('Expected an aftermath.')
      }
      // Visible until the first update, so its pipeline warms along with that of the inhalation.
      expect(rest.visible).toBe(true)
      expect(rest.scale.x).toBe(0)
      layer.place(frame)
      layer.paint(hsl.integer(25, 90, 45))
      expect(rest.scale.x).toBe(1)
      expect(hasHue(rest.tint.value, 25)).toBe(true)
      for (const [progress, shown] of [[0.2, false], [chargePinch, false], [chargePeak, true], [0.8, true]] as const) {
        layer.update(at(progress), timing, 0.1, 0.7)
        expect(rest.visible).toBe(shown)
      }
      expect(rest.gain.value).toBe(layer.gain.value)
      expect(rest.aftermath.value).toBe(layer.aftermath.value)
      // A pipeline takes eight vertex buffers, five of which an instanced mesh needs for itself.
      const buffers = new Set(Object.values(rest.geometry.attributes).filter(attribute => 'isInstancedBufferAttribute' in attribute || 'isInterleavedBufferAttribute' in attribute).map(attribute => ('data' in attribute ? attribute.data : attribute)))
      expect(buffers.size).toBeLessThanOrEqual(3)
      let disposed = 0
      for (const part of [rest, rest.geometry, rest.material] as Array<{addEventListener: (type: 'dispose', heard: () => void) => void}>) {
        part.addEventListener('dispose', () => disposed++)
      }
      layer.dispose()
      expect(disposed).toBe(3)
    }
  })
  for (const id of inhalationIds) {
    test(`${id} fits the room after warmup and scrubs only between the burst and first introduction`, () => {
      const Effect = inhalations[id]
      const layer = new Effect
      const {geometry, material} = layer
      let disposed = 0
      const released = () => disposed++
      geometry.addEventListener('dispose', released)
      material.addEventListener('dispose', released)
      layer.addEventListener('dispose', released)
      try {
        expect(layer.design).toBe(id)
        layer.place(frame)
        layer.paint(hsl.integer(156, 89, 75))
        expect(hasHue(layer.tint.value, 156)).toBe(true)
        expect(layer.geometry).toBe(geometry)
        expect(layer.material).toBe(material)
        for (const count of [2, 3, 4]) {
          const timing = fusionTimingFor(count)
          const burst = introSeconds(implosion, timing)
          const first = introSeconds(timing.rhythm.beats[0], timing)
          const middle = (burst + first) / 2
          for (const time of [0, burst, first, first + 0.1, timing.intro]) {
            layer.update(time, timing, 0.1)
            expect(layer.visible).toBe(false)
          }
          layer.update(middle, timing, 0.13)
          expect(layer.visible).toBe(true)
          expect(layer.age.value).toBeCloseTo(0.5, 12)
          expect(layer.gain.value).toBe(1)
          expect(layer.radius.value).toBe(0.13)
          const {aftermath, story, swell} = layer
          const phases = (progress: number) => {
            layer.update(burst + (first - burst) * progress, timing, 0.1)
            expect(layer.visible).toBe(true)
            return [story, swell, aftermath].map(phase => Math.round(phase.value * 1e6) / 1e6)
          }
          // One after the other, each from 0 to 1.
          expect(phases(chargePinch / 2)).toEqual([0.5, 0, 0])
          expect(phases((chargePinch + chargePeak) / 2)).toEqual([1, 0.5, 0])
          expect(phases((chargePeak + 1) / 2)).toEqual([1, 1, 0.5])
        }
      } finally {
        layer.dispose()
      }
      expect(disposed).toBe(3)
    })
  }
})
