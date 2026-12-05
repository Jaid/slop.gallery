import {expect, test} from 'bun:test'

import {knotBays, knotLayout} from 'knot-materials/exhibition.ts'
import KnotLayout from 'knot-materials/KnotLayout.ts'
import {knotLight, knotLightSlots} from 'knot-materials/KnotLights.ts'

import {knotGalleryBounds} from '../../src/lib/gallery/knotGallery.ts'

test('every candidate row gets a pane over every slot in the longest row', () => {
  const exhibitionSlots = knotLightSlots(knotLayout, knotBays.length, knotGalleryBounds.height)
  expect(exhibitionSlots).toHaveLength(knotBays.length * knotLayout.maxRowLength)
  expect(new Set(knotBays.map((_, row) => exhibitionSlots.filter(slot => slot.row === row).length))).toEqual(new Set([knotLayout.maxRowLength]))
  const layout = new KnotLayout([1, 4, 2])
  const slots = knotLightSlots(layout, 3, 5.8)
  expect(layout.maxRowLength).toBe(4)
  expect(slots).toHaveLength(12)
  for (let row = 0; row < 3; row++) {
    const rowSlots = slots.filter(slot => slot.row === row)
    expect(rowSlots).toHaveLength(4)
    expect(rowSlots.map(slot => slot.position[0])).toEqual(Array.from({length: 4}, (_, slot) => layout.slotX(slot)))
    expect(rowSlots.every(slot => slot.position[1] === 5.8 - knotLight.ceilingInset)).toBe(true)
    expect(rowSlots.every(slot => slot.position[2] === layout.rowZ(row))).toBe(true)
  }
})
test('a lone Knot gets four panes in a square around the spot above it', () => {
  const layout = new KnotLayout([1])
  const slots = knotLightSlots(layout, 1, 5.8)
  expect(slots).toHaveLength(4)
  const ids = new Set(slots.map(slot => slot.id))
  expect(ids.size).toBe(4)
  expect(slots.reduce((sum, slot) => sum + slot.position[0], 0) / 4).toBeCloseTo(layout.slotX(0), 9)
  expect(slots.reduce((sum, slot) => sum + slot.position[2], 0) / 4).toBeCloseTo(layout.rowZ(0), 9)
  for (const slot of slots) {
    expect(Math.abs(slot.position[0] - layout.slotX(0))).toBeGreaterThan(knotLight.size[0] / 2)
    expect(Math.abs(slot.position[2] - layout.rowZ(0))).toBeGreaterThan(knotLight.size[2] / 2)
    expect(slot.position[1]).toBe(5.8 - knotLight.ceilingInset)
  }
})
