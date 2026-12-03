import type {PendantMount} from '../../src/lib/gallery/pendants/CeilingProbe.ts'
import type {Vec3} from '../../src/lib/gallery/types.ts'

import {expect, test} from 'bun:test'

import {bastionCurve, bastionGateLantern} from '../../src/lib/gallery/bastion.ts'
import {corridorLandingLantern} from '../../src/lib/gallery/corridor.ts'
import corridorHall, {corridorHallLanterns} from '../../src/lib/gallery/corridorHall.ts'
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
    for (const [bay, mount] of corridorHallLanterns.entries()) {
      expectNear(lamp(`corridor-lantern_bay_${bay}`).position, below(mount, 0.25))
    }
    expectNear(lamp('corridor-lantern_landing').position, below(corridorLandingLantern, 0.3))
  } finally {
    vault.dispose()
  }
})
test('the Corridor’s hall lanterns hang one in the middle of every bay, down the middle of the hall', () => {
  expect(corridorHallLanterns).toHaveLength(corridorHall.bays.length)
  for (const [bay, {light: [x, , z]}] of corridorHallLanterns.entries()) {
    const [north, south] = corridorHall.bays[bay]
    expect(x).toBeCloseTo(corridorHall.centerX, 9)
    expect(z).toBeCloseTo((north + south) / 2, 9)
  }
  // The Lodge’s west window opens into the middle of its bay, and the lanterns of the bays round it shine through it into the Lodge.
  const [north, south] = corridorHall.bays[corridorHall.windowBay]
  expect((north + south) / 2).toBeCloseTo(lodgeWindow.z, 9)
  expect(slopGallery.lampFences(lamp(`corridor-lantern_bay_${corridorHall.windowBay}`)).toSorted()).toEqual(['corridor', 'lodge'])
  // The last one, at the foot of the flight, shows through the Sienna’s vestibule.
  expect(slopGallery.lampFences(lamp(`corridor-lantern_bay_${corridorHall.bays.length - 1}`)).toSorted()).toEqual(['corridor', 'sienna'])
})
test('the Lobby’s lamps hang under its chandeliers', () => {
  const lobby = slopGallery.room('lobby')
  const chandeliers = ['north', 'middle', 'south'].map(name => lamp(`lobby-chandelier_${name}`))
  expect(chandeliers.map(({position}) => position[2] - lobby.origin[2])).toEqual([...lobbyChandeliers.offsets])
  expect(chandeliers.every(({position}) => position[1] === lobbyChandeliers.lightY)).toBe(true)
})
