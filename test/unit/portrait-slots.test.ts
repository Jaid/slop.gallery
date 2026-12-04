import {describe, expect, test} from 'bun:test'

import {asPortrait, portraitRatioIds, portraitRatios, slotArea, slotAreas, slotFrame, slotPlacard} from '../../src/lib/placement/portraitSlots.ts'
import {placementIssue} from '../../src/lib/placement/wallGeometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {galleryPlacement} from './fixtures/gallery.ts'

const slots = slopGallery.portraitSlots()
const occupied = slots.map(asPortrait)
describe('portrait slots', () => {
  test('ratios run from tallest to widest, as the slot editor cycles through them', () => {
    const aspects = portraitRatioIds.map(ratio => portraitRatios[ratio])
    expect(aspects).toEqual(aspects.toSorted((a, b) => a - b))
  })
  test('frames keep their ratio and area at every size', () => {
    for (const ratio of portraitRatioIds) {
      const [w, h] = ratio.split(':').map(Number)
      for (const area of slotAreas) {
        const frame = slotFrame(ratio, area)
        // Frames are rounded to the millimeter.
        expect(frame.width / frame.height).toBeCloseTo(w / h, 2)
        expect(Math.abs(slotArea(frame) - area) / area).toBeLessThan(0.002)
      }
    }
  })
  test('have unique IDs and frames of their ratio', () => {
    const ids = new Set(slots.map(slot => slot.id))
    expect(ids.size).toBe(slots.length)
    for (const slot of slots) {
      // Rounding both sides to millimeters can shift w − ratio × h by at most half a millimeter per rounded dimension.
      const ratio = portraitRatios[slot.ratio]
      expect(Math.abs(slot.width - ratio * slot.height)).toBeLessThanOrEqual((1 + ratio) * 0.0005 + 1e-12)
    }
  })
  test('stay valid hanging spots with every other slot filled', () => {
    for (const slot of slots) {
      const wall = galleryPlacement.wall(slot.wallId)!
      expect(placementIssue(wall, slot.position, slot.width, slot.height, occupied, {
        ignoreId: slot.id,
        placard: slotPlacard(slot),
      })).toBe('')
      expect(galleryPlacement.contains(slot.position)).toBe(true)
    }
  })
})
