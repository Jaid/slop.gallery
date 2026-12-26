import type {CookieSpot} from '../../src/frames/lib/cookies/cookies.ts'
import type {CookieId} from '../../src/frames/lib/cookies/designs.ts'

import {expect, test} from 'bun:test'

import {vec2} from 'math'

import bakingSheet from '../../src/frames/lib/cookies/bakingSheet.ts'
import CookieMaterial from '../../src/frames/lib/cookies/CookieMaterial.ts'
import {assorted, cookieThickness, piled} from '../../src/frames/lib/cookies/cookies.ts'
import {cutters, simplified} from '../../src/frames/lib/cookies/cutters.ts'
import {designs} from '../../src/frames/lib/cookies/designs.ts'
import IcedCookie from '../../src/frames/lib/cookies/IcedCookie.ts'
import icing from '../../src/frames/lib/cookies/icing.ts'
import {cookieSpan, cookieTexels} from '../../src/frames/lib/cookies/sheetLayout.ts'
import scatter from '../../src/frames/lib/scatter.ts'
import {loadingItems} from '../../src/lib/loadingItems.ts'

const ids = Object.keys(designs) as Array<CookieId>
const kinds = Object.values(designs)
/** Twice the area an outline runs round, positive counterclockwise. */
const area = (outline: ReadonlyArray<readonly [number, number]>) => outline.reduce((sum, [x, y], i) => {
  const [px, py] = outline.at(i - 1)!
  return sum + px * y - x * py
}, 0)
const iced = (seed: number) => {
  const cookie = new IcedCookie(cutters.star, seed)
  designs.partyStar.ice(cookie)
  return cookie
}
/** How high the underside of a cookie lies at a point. */
const under = ({lean = [0, 0], position: [x, y, z]}: CookieSpot, px: number, py: number) => z + lean[0] * (px - x) + lean[1] * (py - y)
test('every cutter fits its part of the sheet and keeps its shape in fewer points', () => {
  for (const outline of Object.values(cutters)) {
    expect(Math.max(...outline.flat().map(Math.abs))).toBeLessThan(cookieSpan / 2 - 0.01)
    const coarse = simplified(outline, 0.12)
    expect(coarse.length).toBeLessThan(40)
    expect(area(outline)).toBeGreaterThan(0.2)
    expect(area(coarse) / area(outline)).toBeCloseTo(1, 1)
  }
})
test('a cookie is iced the same way every time, with dough left bare and no two of a kind alike', () => {
  const [first, again, other] = [iced(4), iced(4), iced(5)]
  expect(again.height).toEqual(first.height)
  expect(again.tone).toEqual(first.tone)
  expect(other.height).not.toEqual(first.height)
  expect(first.cover.includes(1)).toBe(true)
  expect(first.cover.includes(0)).toBe(true)
  expect(first.height.every(height => height >= 0 && height < 0.12)).toBe(true)
})
test('a cookie comes out the same wherever on whichever sheet it lies', () => {
  const [alone, among] = [[designs.stocking], [designs.redBell, designs.yellowBauble, designs.stocking]].map(own => bakingSheet(own))
  // The third lies on the left of the second row.
  for (let row = 0; row < cookieTexels; row += 7) {
    const [from, other] = [row * alone.width * 4, (row + cookieTexels) * among.width * 4]
    for (const key of ['reliefs', 'tones'] as const) {
      expect(among[key].subarray(other, other + cookieTexels * 4)).toEqual(alone[key].subarray(from, from + cookieTexels * 4))
    }
  }
})
test('the cookies start as bare dough and take the icing the worker paints on them', async () => {
  const few = ids.slice(0, 5)
  const {ready, relief, tone} = icing(few)
  const bare = [relief.value, tone.value]
  expect(bare.map(({image}) => (image as ImageData).width)).toEqual([1, 1])
  expect((bare[1].image as ImageData).data[3]).toBe(0)
  expect(loadingItems()).toContain('cookie-icing')
  await ready
  const {height, reliefs, tones, width} = bakingSheet(few.map(id => designs[id]))
  for (const [node, stand, data] of [[relief, bare[0], reliefs], [tone, bare[1], tones]] as const) {
    expect(node.value.image).toEqual({
      data,
      height,
      width,
    })
    // As sharp and as colored as what stood in for it, so the material keeps its pipeline.
    for (const key of ['anisotropy', 'colorSpace', 'format', 'generateMipmaps', 'magFilter', 'minFilter', 'type'] as const) {
      expect(node.value[key]).toBe(stand[key])
    }
  }
  expect(loadingItems()).not.toContain('cookie-icing')
}, 20_000)
test('cookies whose icing fails stay bare', async () => {
  const [original, warn] = [globalThis.Worker, console.warn]
  const warnings: Array<unknown> = []
  globalThis.Worker = class extends EventTarget {
    constructor() {
      super()
      queueMicrotask(() => this.dispatchEvent(new ErrorEvent('error', {message: 'The oven is cold.'})))
    }

    postMessage() {}

    terminate() {}
  } as unknown as typeof Worker
  console.warn = (...parts: Array<unknown>) => warnings.push(...parts)
  try {
    const material = new CookieMaterial(ids)
    await material.ready
    expect(String(warnings[1])).toContain('The oven is cold.')
    expect(loadingItems()).not.toContain('cookie-icing')
    material.dispose()
  } finally {
    globalThis.Worker = original
    console.warn = warn
  }
})
test('cookies dropped in a heap rest on the floor and on each other', () => {
  const spots = Array.from({length: 24}, (_, seed): CookieSpot => ({
    angle: scatter(seed, 1) * 6,
    design: kinds.findIndex(({cutter}) => cutter === 'round'),
    position: [scatter(seed, 2) * 0.3, scatter(seed, 3) * 0.3, 0],
    seed,
    size: 0.14,
  }))
  const heap = piled(kinds, spots, () => 0)
  expect(heap[0].position[2]).toBe(0)
  expect(Math.max(...heap.map(({position}) => position[2]))).toBeGreaterThan(2 * cookieThickness)
  for (const [i, upper] of heap.entries()) {
    const [x, y] = upper.position
    let gap = Infinity
    for (let k = 0; k < 400; k++) {
      const [angle, away] = [scatter(k, 4) * Math.PI * 2, 0.062 * Math.sqrt(scatter(k, 5))]
      const [px, py] = [x + Math.cos(angle) * away, y + Math.sin(angle) * away]
      const below = heap.slice(0, i).filter(({position}) => Math.hypot(px - position[0], py - position[1]) < 0.06)
      const support = Math.max(0, ...below.map(lower => under(lower, px, py) + cookieThickness))
      gap = Math.min(gap, under(upper, px, py) - support)
    }
    // It may dip into the rim of another by less than its shoulder is round, and never hovers.
    expect(gap).toBeGreaterThan(-0.004)
    expect(gap).toBeLessThan(0.004)
  }
})
test('lookalikes keep their distance', () => {
  const places = Array.from({length: 44}, (_, i) => [Math.cos(i / 44 * Math.PI * 2) * 0.75, Math.sin(i / 44 * Math.PI * 2) * 0.75] as const)
  const order = assorted(kinds, places, 3)
  const dealt = new Set(order)
  expect(dealt.size).toBe(kinds.length)
  for (const [i, design] of order.entries()) {
    for (const [j, other] of order.entries()) {
      if (i < j && design === other) {
        expect(vec2.distance(places[j], places[i])).toBeGreaterThan(0.4)
      }
    }
  }
})
