import type {Canvas} from '../../src/canvas_materials/lib/canvasMaterialParameters.ts'

import {expect, test} from 'bun:test'

import defaultPortraits, {hangDefaultWorks, readPortraitCount} from '../../src/lib/gallery/defaultPortraits.ts'
import Portfolio from '../../src/portfolios/base/Portfolio.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import sandbox from '../../src/worlds/sandbox/cell.ts'

const slots = slopGallery.portraitSlots()
const {artworks} = slopGallery
/** the gallery’s works of the ratios it has slots for, the others staying in the catalog */
const hangable = artworks.filter(work => slots.some(slot => slot.ratio === work.ratio))
test('default works hang in distinct slots of their ratio, taking the slot’s size', () => {
  const portraits = defaultPortraits(7)
  expect(portraits.map(portrait => portrait.id)).toEqual(hangable.map(artwork => artwork.id))
  const used = new Set<string>
  for (const [index, portrait] of portraits.entries()) {
    const slot = slots.find(candidate => candidate.wallId === portrait.wallId && candidate.position.every((value, axis) => value === portrait.position[axis]))!
    expect(slot.ratio).toBe(hangable[index].ratio)
    expect([portrait.width, portrait.height, portrait.rotation]).toEqual([slot.width, slot.height, slot.rotation])
    expect(portrait.hung).toBe(true)
    expect(used.has(slot.id)).toBe(false)
    used.add(slot.id)
  }
})
test('the seed decides the assignment, and the same seed repeats it', () => {
  expect(defaultPortraits(7)).toEqual(defaultPortraits(7))
  const layouts = new Set([1, 2, 3, 4, 5].map(seed => JSON.stringify(defaultPortraits(seed).map(portrait => portrait.position))))
  expect(layouts.size).toBeGreaterThan(1)
})
test('with fewer slots than works, as in the Sandbox, the seed draws which works hang, as many of each ratio as it has slots for', () => {
  const sandboxSlots = sandbox.portraitSlots()
  const hung = Map.groupBy(sandbox.artworks, artwork => artwork.ratio).entries().reduce((sum, [ratio, works]) => sum + Math.min(works.length, sandboxSlots.filter(slot => slot.ratio === ratio).length), 0)
  const hang = (seed: number) => hangDefaultWorks(sandboxSlots, sandbox.artworks, seed)
  for (const seed of [1, 2, 3, 4, 5]) {
    const portraits = hang(seed)
    expect(portraits).toHaveLength(hung)
    const spots = new Set(portraits.map(portrait => `${portrait.wallId} ${portrait.position.join()}`))
    expect(spots.size).toBe(hung)
    for (const portrait of portraits) {
      const slot = sandboxSlots.find(candidate => candidate.wallId === portrait.wallId && candidate.position.every((value, axis) => value === portrait.position[axis]))!
      expect(slot.ratio).toBe(sandbox.artworks.find(artwork => artwork.id === portrait.id)!.ratio)
    }
  }
  expect(hang(7)).toEqual(hang(7))
  const selections = new Set([1, 2, 3, 4, 5].map(seed => hang(seed).map(portrait => portrait.id).toSorted().join()))
  expect(selections.size).toBeGreaterThan(1)
})
test('works of a ratio without a slot stay in the catalog', () => {
  const portraits = hangDefaultWorks(slots.filter(slot => slot.ratio !== '1:1'), artworks, 1)
  expect(portraits.length).toBeGreaterThan(0)
  expect(portraits.filter(portrait => artworks.find(work => work.id === portrait.id)!.ratio === '1:1')).toEqual([])
  expect(hangDefaultWorks([], artworks, 1)).toEqual([])
})
test('?portraits caps the selection or repeats works in spare matching slots', () => {
  const compatible = slots.filter(slot => artworks.some(work => work.ratio === slot.ratio))
  for (const count of [0, 4, artworks.length + 1, compatible.length + 100]) {
    const portraits = hangDefaultWorks(slots, artworks, 7, readPortraitCount(`?portraits=${count}`))
    expect(portraits).toHaveLength(Math.min(count, compatible.length))
    const sources = new Set(portraits.map(portrait => portrait.source))
    const ids = new Set(portraits.map(portrait => portrait.id))
    expect(sources.size).toBe(Math.min(count, hangable.length))
    expect(ids.size).toBe(portraits.length)
    const occupied = portraits.map(portrait => {
      const slot = compatible.find(candidate => candidate.wallId === portrait.wallId && candidate.position.every((value, axis) => value === portrait.position[axis]))!
      const artwork = artworks.find(work => work.source === portrait.source)!
      expect(slot.ratio).toBe(artwork.ratio)
      expect(portrait.portfolioTitle).toBe(artwork.portfolioTitle)
      return slot.id
    })
    const spots = new Set(occupied)
    expect(spots.size).toBe(portraits.length)
    expect(hangDefaultWorks(slots, artworks, 7, count)).toEqual(portraits)
  }
  expect(hangDefaultWorks([], [], 7, 100)).toEqual([])
})
test('a work hangs on its own canvas material unless ?canvas_material puts every work on another, which leaves its values for shader parameters behind', () => {
  const meta = {
    title: 'Test Work',
    creator: 'Tester',
    description: 'Only here to be tested.',
    source: 'image.jxl',
    ratio: '1:1',
  } as const
  const {artworks: works} = new Portfolio('Test Portfolio', {
    tiled: {
      ...meta,
      canvasMaterial: 'azulejo',
      canvasParameters: {scale: 2},
    },
    flat: meta,
  })
  const own: Array<Canvas> = [{
    canvasMaterial: 'azulejo',
    canvasParameters: {scale: 2},
  }, {}]
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location')
  try {
    const cases: ReadonlyArray<[string, Array<Canvas>]> = [
      ['', own],
      ['canvas_material=velvet', own],
      ['new_canvas_material=linen', own],
      ['canvas_material=azulejo', [own[0], {canvasMaterial: 'azulejo'}]],
      ['canvas_material=linen', [{canvasMaterial: 'linen'}, {canvasMaterial: 'linen'}]],
    ]
    for (const [query, expected] of cases) {
      Object.defineProperty(globalThis, 'location', {
        configurable: true,
        value: new URL(`https://slop.gallery/?${query}`),
      })
      const portraits = hangDefaultWorks(slots, works, 1)
      expect(portraits.map(({canvasMaterial, canvasParameters}): Canvas => ({
        canvasMaterial,
        canvasParameters,
      }))).toEqual(expected)
    }
  } finally {
    if (location) {
      Object.defineProperty(globalThis, 'location', location)
    } else {
      Reflect.deleteProperty(globalThis, 'location')
    }
  }
})
test('only a nonnegative integer overrides the default portrait count', () => {
  for (const search of ['', '?portraits', '?portraits=-1', '?portraits=2.5', '?portraits=false']) {
    expect(readPortraitCount(search)).toBeUndefined()
  }
})
