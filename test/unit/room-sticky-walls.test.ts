import {expect, test} from 'bun:test'

import {maximumFrameReach} from '../../src/frames/base/PortraitFrame.ts'
import portraitLabel from '../../src/lib/gallery/portraitLabel.ts'
import {slotFrame} from '../../src/lib/placement/portraitSlots.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import walls from './fixtures/gallery.ts'

const sticky = walls.filter(wall => wall.sticky !== false)
test('only the stairways, passages, cistern, tunnel, Oculus’ apse and Forge’s vestibule have walls that refuse portraits', () => {
  const others = walls.filter(wall => wall.sticky === false).map(wall => wall.id)
  expect(others.filter(id => !/^(?:antechamber|corridor|exhibition|hallway|moonfall)-stairs_|^corridor-(?:landing_)?wall_\d+$|^bastion-(?:approach|climb_approach|climb_hairpin|climb_mouth|climb_run|curve|link|lodge-spur|mouth)_wall_\d+$|^bastion-cistern_round$|^bastion-lodge-spur_end$|^exhibition-(?:(?:north|south)_)?(?:east|west)$|^exhibition-(?:east|west)_(?:north|south)_stub$|^forge-vestibule$|^oculus-north(?:east|west)?$/u.test(id))).toEqual([])
  expect(sticky.some(wall => wall.curveRadius)).toBe(false)
  for (const room of ['antechamber', 'banquet', 'lobby', 'lodge', 'moonfall', 'oculus', 'salon', 'sienna', 'vesper']) {
    expect(sticky.some(wall => wall.room === room)).toBe(true)
  }
})
test('the Bastion takes works with their placards at the marked spots on the curve, in the spur, in both elbows and in the cistern', () => {
  const square = slotFrame('1:1', 15_000)
  const small = slotFrame('1:1', 7500)
  const landscape = slotFrame('16:9', 7500)
  // From each eye to the point on the wall’s face, not the walls behind it.
  const spots = [
    ['curve_wall_1', [9.217, -4.38, -39.832], [3.978, 0.321, -0.18], square],
    ['curve_wall_2', [7.519, -4.38, -39.953], [1.507, 0.317, -4.242], square],
    ['curve_wall_3', [-9.733, -4.38, -38.008], [-0.839, 0.487, -3.452], square],
    ['curve_wall_15', [-14.19, -4.272, -36.302], [0.205, 0.234, -3.323], small],
    ['lodge-spur_wall_3', [-17.86, -3.382, -31.658], [2.325, 0.047, -1.116], small],
    ['mouth_wall_2', [11.122, -2.28, -25.408], [0.1, -0.317, 3.303], landscape],
    ['climb_mouth_wall_3', [-27.664, -2.398, -23.74], [-2.531, -0.142, -0.166], landscape],
    // The skirting rises toward the middle of the cistern, so the placard goes above the frame.
    ['cistern_flat', [-16.471, 2.492, -41.903], [-1.073, 0.494, 3.798], square, 'above'],
  ] as const
  for (const [id, eye, direction, {width, height}, placard = 'below'] of spots) {
    expect(slopGallery.placement.findPlacement([...eye], [...direction], width, height, []), id).toMatchObject({
      wallId: `bastion-${id}`,
      valid: true,
      placard,
    })
  }
  expect(sticky.filter(wall => wall.room === 'bastion').map(wall => wall.id).toSorted()).toEqual(spots.map(([id]) => `bastion-${id}`).toSorted())
})
const issue = (id: string, u: number, y: number) => {
  const wall = slopGallery.placement.wall(`bastion-${id}`)!
  return slopGallery.placement.placementIssue(wall, wallPosition(wall, u, wall.center[1] + y), 0.8, 0.8, [], {placard: 'none'})
}
test('a work on the Bastion’s walls has to clear the rising skirting, the falling vault and the arches beside the elbows', () => {
  expect(issue('curve_wall_2', 6.35, 3.05)).toBe('frame')
  expect(issue('curve_wall_1', -4, 1.6)).toBe('')
  expect(issue('curve_wall_1', 4, 1.6)).toBe('frame')
  expect(issue('curve_wall_15', 2, 2.4)).toBe('')
  expect(issue('curve_wall_15', -2, 2.4)).toBe('frame')
  expect(issue('lodge-spur_wall_3', 0, 1.9)).toBe('')
  expect(issue('lodge-spur_wall_3', -1.1, 1.9)).toBe('frame')
  expect(issue('mouth_wall_2', 1.3, 1.2)).toBe('frame')
  expect(issue('climb_mouth_wall_3', -1.5, 1.2)).toBe('frame')
})
test('the flat cistern wall keeps works clear of its skirting, half dome, window and culvert', () => {
  expect(issue('cistern_flat', 0, 2)).toBe('frame')
  expect(issue('cistern_flat', 0, 4.2)).toBe('')
  expect(issue('cistern_flat', 4.9, 4.2)).toBe('frame')
  expect(issue('cistern_flat', -4.15, 2)).toBe('doorway')
  expect(issue('cistern_flat', 4.15, 1.1)).toBe('doorway')
})
test('only the west elbow takes works up to the ceiling, stopping short of the adjoining cornice', () => {
  expect(issue('mouth_wall_2', 0, 1.65)).toBe('frame')
  expect(issue('climb_mouth_wall_3', 0, 1.65)).toBe('')
  expect(issue('climb_mouth_wall_3', 1.5, 1.65)).toBe('frame')
})
test('a square at the west elbow can put its placard above the frame where the cornice used to be', () => {
  const {placement} = slopGallery
  const wallId = 'bastion-climb_mouth_wall_3'
  const {width, height} = slotFrame('1:1', 7500)
  const placed = placement.findPlacement([-27.664, -2.398, -23.74], [-2.531, -0.142, -0.166], width, height, [])!
  expect(placed).toMatchObject({
    wallId,
    valid: true,
    placard: 'above',
  })
  const card = placement.placardLayout({
    height,
    wallId,
    labelAbove: true,
  }, maximumFrameReach)
  const wall = placement.wall(wallId)!
  const y = placed.position[1] - wall.center[1]
  // The former cornice was hit 2.136 m above the paving.
  expect(y + card.bottom).toBeLessThan(2.136)
  expect(y + card.top).toBeGreaterThan(2.136)
  expect(y + card.top + portraitLabel.clearance).toBeLessThan(wall.height)
  expect(placement.placardGap('bastion-curve_wall_2')).toBe(portraitLabel.gap)
})
test('every portrait slot hangs in front of a sticky wall of its own room, within its width', () => {
  for (const slot of slopGallery.portraitSlots()) {
    const wall = sticky.find(value => value.id === slot.wallId)
    expect(wall?.room && slot.id.startsWith(`${wall.room}-`)).toBe(true)
    const u = (slot.position[0] - wall!.center[0]) * Math.cos(wall!.rotation) - (slot.position[2] - wall!.center[2]) * Math.sin(wall!.rotation)
    expect(Math.abs(u)).toBeLessThan(wall!.width / 2)
  }
})
