import {expect, test} from 'bun:test'

import {slotFrame} from '../../src/lib/placement/portraitSlots.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import walls from './fixtures/gallery.ts'

const sticky = walls.filter(wall => wall.sticky !== false)
test('only the stairways, passages, tunnel, Oculus’ apse and Forge’s vestibule have walls that refuse portraits', () => {
  const others = walls.filter(wall => wall.sticky === false).map(wall => wall.id)
  expect(others.filter(id => !/^(?:antechamber|corridor|exhibition|hallway|moonfall)-stairs_|^corridor-(?:landing_)?wall_\d+$|^bastion-(?:approach|climb_approach|climb_hairpin|climb_mouth|climb_run|curve|link|lodge-spur|mouth)_wall_\d+$|^bastion-cistern_(?:flat|round)$|^bastion-lodge-spur_end$|^exhibition-(?:(?:north|south)_)?(?:east|west)$|^exhibition-(?:east|west)_(?:north|south)_stub$|^forge-vestibule$|^oculus-north(?:east|west)?$/u.test(id))).toEqual([])
  expect(sticky.some(wall => wall.curveRadius)).toBe(false)
  for (const room of ['antechamber', 'banquet', 'lobby', 'lodge', 'moonfall', 'oculus', 'salon', 'sienna', 'vesper']) {
    expect(sticky.some(wall => wall.room === room)).toBe(true)
  }
})
test('the Bastion’s level north wall takes portraits below the ribs of its vault', () => {
  const wallId = 'bastion-curve_wall_2'
  expect(sticky.filter(wall => wall.room === 'bastion').map(wall => wall.id)).toEqual([wallId])
  const {width, height} = slotFrame('1:1', slopGallery.portraitArea(wallId, 'bastion'))
  // From behind the apse’s east shoulder, aiming at the wall and then higher up into the vault.
  const aim = (rise: number) => slopGallery.placement.findPlacement([7.519, -4.38, -39.953], [1.507, rise, -4.242], width, height, [])
  expect(aim(0.317)).toMatchObject({
    wallId,
    valid: true,
    placard: 'below',
  })
  expect(aim(1.4)).toMatchObject({
    wallId,
    valid: false,
    reason: 'frame',
  })
})
test('every portrait slot hangs in front of a sticky wall of its own room, within its width', () => {
  for (const slot of slopGallery.portraitSlots()) {
    const wall = sticky.find(value => value.id === slot.wallId)
    expect(wall?.room && slot.id.startsWith(`${wall.room}-`)).toBe(true)
    const u = (slot.position[0] - wall!.center[0]) * Math.cos(wall!.rotation) - (slot.position[2] - wall!.center[2]) * Math.sin(wall!.rotation)
    expect(Math.abs(u)).toBeLessThan(wall!.width / 2)
  }
})
