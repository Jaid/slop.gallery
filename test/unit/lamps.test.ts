import type {PendantMount} from '../../src/lib/gallery/pendants/CeilingProbe.ts'
import type {Vec3} from '../../src/lib/gallery/types.ts'

import {expect, test} from 'bun:test'

import {bastionCurve, bastionGateLantern} from '../../src/lib/gallery/bastion.ts'
import {corridorHall, corridorHallLanterns, corridorLandingLantern, corridorPassage} from '../../src/lib/gallery/corridor.ts'
import {lobbyChandeliers} from '../../src/lib/gallery/lobbyVault.ts'
import {lodgeWindow} from '../../src/lib/gallery/lodge.ts'
import RouteVaultGeometry from '../../src/lib/gallery/passages/RouteVaultGeometry.ts'
import {routePendantMounts} from '../../src/lib/gallery/pendants/mounts.ts'
import {visibleLamps} from '../../src/worlds/gallery/activations.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

const lamps = slopGallery.lamps()
const byId = new Map(lamps.map(lamp => [lamp.id, lamp]))
const lamp = (id: string) => {
  const result = byId.get(id)
  if (!result) {
    throw new Error(`The gallery has no lamp “${id}”.`)
  }
  return result
}
const expectNear = (actual: Vec3, expected: Vec3) => {
  for (const [index, value] of actual.entries()) {
    expect(value).toBeCloseTo(expected[index], 3)
  }
}
const below = ({light: [x, y, z]}: PendantMount, distance: number): Vec3 => [x, y - distance, z]
test('every lamp has a world-wide id of its own and lies in its own room', () => {
  expect(byId.size).toBe(lamps.length)
  for (const {id, position, room} of lamps) {
    expect(`${id} in ${slopGallery.roomAt(position)?.id}`).toBe(`${id} in ${room}`)
  }
})
test('the fences only keep lamps that exist, and none of the room they lie in, which are on there anyway', () => {
  for (const {id: room} of slopGallery.rooms) {
    for (const fence of slopGallery.fencesIn(room)) {
      for (const id of visibleLamps(fence)) {
        expect(`${fence} keeps ${lamp(id).room === room ? `${room}’s own ` : ''}${id}`).toBe(`${fence} keeps ${id}`)
      }
    }
  }
})
test('a lamp shines in its own room and in the fences that keep it', () => {
  expect(slopGallery.lampFences(lamp('lodge-fire')).toSorted()).toEqual(['bastion', 'corridor', 'lodge'])
  expect(slopGallery.lampFences(lamp('exhibition-tunnel_south')).toSorted()).toEqual(['exhibition', 'moonfall', 'oculus'])
  expect(slopGallery.lampFences(lamp('exhibition-west_stairway_door')).toSorted()).toEqual(['exhibition', 'lobby', 'oculus'])
  // The lamp at the tunnel’s low north end, the one that casts shadows up through the Lobby’s glazed floor, only shines for the part of the Lobby around that floor.
  expect(lamp('exhibition-tunnel_north').shadow).toBe(true)
  expect(slopGallery.lampFences(lamp('exhibition-tunnel_north')).toSorted()).toEqual(['exhibition', 'lobby-north', 'moonfall', 'oculus'])
  // The lantern behind the apse’s gate lights the platform through the gate and both windows beside it.
  expect(slopGallery.lampFences(lamp('bastion-lantern_north')).toSorted()).toEqual(['bastion', 'lodge', 'oculus'])
  expect(slopGallery.lampFences(lamp('corridor-lantern_landing')).toSorted()).toEqual(['corridor', 'sienna'])
  expect(slopGallery.lampFences(lamp('sienna-chandelier')).toSorted()).toEqual(['corridor', 'lobby', 'sienna', 'vesper'])
})
test('the passages’ lamps hang under the lanterns the fixtures hang from their vaults and ribs', () => {
  const vault = new RouteVaultGeometry(bastionCurve)
  try {
    const [{light}] = routePendantMounts(bastionCurve, [vault.shell, vault.ribs], [bastionGateLantern])
    expectNear(lamp('bastion-lantern_north').position, [light[0], light[1] - 0.6, light[2]])
    for (const [id, mount] of Object.entries(corridorHall.lanterns)) {
      expectNear(lamp(`corridor-${id}`).position, below(mount, 0.3))
    }
    expectNear(lamp('corridor-lantern_landing').position, below(corridorLandingLantern, 0.3))
  } finally {
    vault.dispose()
  }
})
test('the Corridor’s hall lanterns hang at both of its ends and in its middle', () => {
  const hall = corridorPassage.spans[3]
  const {lantern_north: north, lantern_window: window, lantern_middle: middle, lantern_south: south} = corridorHall.lanterns
  expect(north.light[2] - hall.start[1] - hall.from).toBeLessThan(0.2)
  expect(window.light[2]).toBeCloseTo(lodgeWindow.z)
  expect(middle.light[2]).toBeCloseTo(hall.start[1] + hall.length / 2)
  expect(hall.start[1] + hall.to - south.light[2]).toBeLessThan(0.2)
  // Pools, not a row of closely spaced bulbs or a long unlit stretch.
  for (const [i, mount] of corridorHallLanterns.slice(1).entries()) {
    const spacing = mount.light[2] - corridorHallLanterns[i].light[2]
    expect(spacing).toBeGreaterThan(6)
    expect(spacing).toBeLessThan(15)
  }
})
test('the Lobby’s lamps hang under its chandeliers', () => {
  const lobby = slopGallery.room('lobby')
  const chandeliers = ['north', 'middle', 'south'].map(name => lamp(`lobby-chandelier_${name}`))
  expect(chandeliers.map(({position}) => position[2] - lobby.origin[2])).toEqual([...lobbyChandeliers.offsets])
  expect(chandeliers.every(({position}) => position[1] === lobbyChandeliers.lightY)).toBe(true)
})
