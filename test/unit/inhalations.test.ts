import {describe, expect, test} from 'bun:test'

import hsl from 'okhsl'
import {Color} from 'three/webgpu'

import Astrolabe from '../../src/inhalations/Astrolabe.ts'
import {inhalationIds, rolledInhalation} from '../../src/inhalations/choice.ts'
import {inhalations} from '../../src/inhalations/index.ts'
import Slipstream from '../../src/inhalations/Slipstream.ts'
import Wellspring from '../../src/inhalations/Wellspring.ts'
import {environmentRandom} from '../../src/lib/environmentSeed.ts'
import {implosion, introSeconds} from '../../src/lib/gallery/fusion/intro.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import PortalVisuals, {paletteOf, portalPalette} from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionTimingFor} from '../../src/lib/gallery/fusion/timing.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'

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
  test('the default picks Wellspring, all nine have reproducible seeds of their own', () => {
    expect([0, 12, 17, 9, 2, 4, 37, 20, 1].map(rolledInhalation)).toEqual(['wellspring', 'astrolabe', 'starfall', 'stormcall', 'slipstream', 'tesseract', 'seraph', 'collider', 'rupture'])
    expect(Object.keys(inhalations)).toEqual([...inhalationIds])
    for (let seed = 1; seed <= 128; seed++) {
      const expected = environmentRandom(seed).makeChild(['fusion', 'inhalation']).rollItem(inhalationIds)
      expect(rolledInhalation(seed)).toBe(expected)
    }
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
        expect(inhalation.tint.value.getHex()).toBe(hsl.integer(hue, 97, 68))
        expect(inhalation.rim.value.getHex()).toBe(hsl.integer(hue, 70, 90))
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
  test('Wellspring draws two continuous strands and their spray from each of eight eddies on the floor', () => {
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
      const perSpring = 1 + 272 + 2 * 128
      expect(springs.count).toBe(8 * perSpring)
      for (let i = 0; i < springs.count; i += perSpring) {
        expect(water.getX(i)).toBe(-1)
        const strands = [[], []] as [Array<number>, Array<number>]
        for (let j = i + 1; j < i + perSpring; j++) {
          if (water.getX(j) === 1) {
            strands[water.getZ(j)].push(water.getY(j))
          }
        }
        for (const strand of strands) {
          expect(strand).toEqual(Array.from({length: 128}, (_, slice) => slice + 0.5))
        }
      }
    } finally {
      springs.dispose()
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
        expect(layer.tint.value.getHex()).toBe(hsl.integer(156, 97, 68))
        expect(layer.geometry).toBe(geometry)
        expect(layer.material).toBe(material)
        for (const count of [2, 3, 4]) {
          const timing = fusionTimingFor(count)
          const burst = introSeconds(implosion, timing)
          const start = introSeconds(timing.rhythm.gathering[0], timing)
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
          layer.update(start, timing, 0.1)
          expect(layer.visible).toBe(id !== 'slipstream')
          layer.update((start + first) / 2, timing, 0.1)
          expect(layer.visible).toBe(true)
          if (!(layer instanceof Slipstream)) {
            continue
          }
          expect(layer.count).toBe(280)
          expect(layer.clock.value).toBeCloseTo(0.7, 12)
        }
      } finally {
        layer.dispose()
      }
      expect(disposed).toBe(3)
    })
  }
})
