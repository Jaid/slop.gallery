import type {Vec3} from '../../src/lib/gallery/types.ts'

import {expect, test} from 'bun:test'

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import Minimap from '#component/GalleryMinimap'
import slopGallery from '#src/worlds/gallery/index.ts'

import createGrabController from '../../src/components/Scene/interaction/grabController.ts'
import {portraitFrame} from '../../src/frames/index.ts'
import {markPortraitInteracted, useGallery} from '../../src/lib/gallery.ts'
import {climbApex} from '../../src/lib/gallery/climb.ts'
import {corridorLanding, corridorStairs} from '../../src/lib/gallery/corridor.ts'
import {hallwayFloors, hallwayStairs} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '../../src/lib/gallery/lobbyBalcony.ts'
import lowerGallery from '../../src/lib/gallery/lowerGallery.ts'
import {minimapPortrait, minimapRooms, minimapViewBox, portraitMarkerMinimumThickness, positionFloor} from '../../src/lib/gallery/minimap.ts'
import portraitObjects from '../../src/lib/gallery/portraitObjects.ts'
import {stairFlights, stairTurn} from '../../src/lib/gallery/staircase.ts'
import {minimapHeading} from '../../src/lib/minimapPlayer.ts'
import samplePortraits from './fixtures/portraits.ts'

type PortraitObject = Parameters<typeof portraitObjects.set>[1]

/** where the eyes of a player standing on the floor at the height are */
const eye = ([x, floor, z]: Readonly<Vec3>): Vec3 => [x, floor + 1.62, z]
const initial = useGallery.getInitialState()
const floors = ['lower', 'base', 'upper'] as const
/** every floor of the map with the player in the Forge, by floor */
const renderFloors = (portraits = initial.portraits) => Object.fromEntries(floors.map(floor => [floor, renderToStaticMarkup(createElement(Minimap, {
  floor,
  portraits,
  pose: {
    position: [-13.869, 1.62, -19.272],
    direction: [1, 0, 0],
  },
  room: 'forge',
}))])) as Record<typeof floors[number], string>
test.each([
  [[0, 0, -1], 0],
  [[1, 0, 0], 90],
  [[0, 0, 1], 180],
  [[-1, 0, 0], -90],
  [[0.5, 0.8, -0.5], 45],
] as const)('the red cone projects direction %j to %d degrees', (direction, degrees) => {
  expect(minimapHeading([...direction])).toBeCloseTo(degrees)
})
test('every floor shares a scale and frames every room’s drawing', () => {
  const [x, z, width, height] = minimapViewBox.split(' ').map(Number)
  for (const floor of floors) {
    expect(minimapRooms.some(room => room.floor === floor)).toBe(true)
  }
  for (const {frame: [roomX, roomZ, roomWidth, roomDepth]} of minimapRooms) {
    expect(roomX).toBeGreaterThan(x)
    expect(roomX + roomWidth).toBeLessThan(x + width)
    expect(roomZ).toBeGreaterThan(z)
    expect(roomZ + roomDepth).toBeLessThan(z + height)
  }
})
test('every floor renders every room’s drawing on it without visible labels, numbers or legends', () => {
  const rendered = renderFloors()
  const html = Object.values(rendered).join('')
  expect(html.match(/<svg\b/gu)).toHaveLength(floors.length + minimapRooms.length)
  expect(html.match(/viewBox="/gu)).toHaveLength(floors.length + minimapRooms.length)
  expect(html).not.toContain('Upper level')
  expect(html).not.toContain('Lower level')
  expect(html).not.toMatch(/<(?:button|h[1-6]|text)\b/u)
  expect(rendered.base).toContain('translate(-13.869 -19.272) rotate(90)')
  // Every room’s drawing on its own floor, placed at the room’s origin.
  for (const room of minimapRooms) {
    expect(rendered[room.floor].split(`<g data-room="${room.id}" opacity="${room.opacity('forge')}" transform="${room.transform}"><svg `)).toHaveLength(2)
  }
  expect(html.match(/<rect[^>]+data-portrait=/gu) ?? []).toHaveLength(initial.portraits.length * floors.length)
  expect(html).not.toMatch(/<circle[^>]+data-portrait=/u)
  expect(html.match(/data-tone="untouched"/gu) ?? []).toHaveLength(initial.portraits.length * floors.length)
  const players = html.match(/<path[^>]+aria-label="Your position"[^>]*>/gu)!
  expect(players).toHaveLength(floors.length)
  expect(players.filter(player => player.includes('display="inline"'))).toHaveLength(1)
})
test('every floor renders each work as a rectangle of its marker size in its tone', () => {
  const portraits = [
    {
      ...samplePortraits[0],
      id: 'tone-untouched',
    },
    {
      ...samplePortraits[1],
      id: 'tone-interacted',
      interacted: true,
    },
    {
      ...samplePortraits[2],
      id: 'tone-imported',
      imported: true,
      interacted: true,
    },
  ]
  const html = Object.values(renderFloors(portraits)).join('')
  for (const tone of ['untouched', 'interacted', 'imported']) {
    expect(html.match(new RegExp(`data-tone="${tone}"`, 'gu')) ?? []).toHaveLength(floors.length)
  }
  const marker = minimapPortrait(portraits[0])
  expect(html).toContain(`width="${marker.width}"`)
  expect(html).toContain(`height="${marker.thickness}"`)
  expect(html).toContain(`x="${-marker.width / 2}"`)
  expect(html).toContain(`y="${-marker.thickness / 2}"`)
  expect(html).toContain(`transform="translate(${marker.center[0]} ${marker.center[1]}) rotate(${marker.angle})"`)
})
test('the room the player stands in shows a little stronger than the others', () => {
  const current = minimapRooms.find(room => room.id === initial.room)!
  const others = minimapRooms.filter(room => room.id !== current.id)
  // on every floor it shows on
  for (const room of minimapRooms.values().filter(({id}) => id === current.id)) {
    expect(room.opacity(initial.room)).toBe(current.opacity(initial.room))
  }
  expect(current.opacity(initial.room)).toBeLessThan(1)
  for (const room of others) {
    expect(room.opacity(initial.room)).toBeGreaterThan(0)
    expect(room.opacity(initial.room)).toBeLessThan(current.opacity(initial.room))
    expect(room.opacity(room.id)).toBe(current.opacity(initial.room))
  }
})
test('works hanging on the Lobby balcony’s picture walls and anywhere in the Hallway show on the upper floor', () => {
  for (const [wallId, position, floor] of [
    ['lobby-east', [7.85, 1.8, 0], 'base'],
    ['lobby-upper_east', [8.85, 7.8, -12], 'upper'],
    ['lobby-upper_south', [-3, 7.8, 7.85], 'upper'],
    ['hallway-back_north', [-1.3, 4.6, 21.55], 'upper'],
    ['hallway-alcove_south', [2, 6.2, 21.15], 'upper'],
    ['hallway-west', [-11.8, 7.8, 11.5], 'upper'],
    ['salon-upper_east', [18.85, 8.18, -22], 'upper'],
    ['salon-east', [19.85, 2.8, -24], 'base'],
  ] as const) {
    expect(minimapPortrait({
      ...samplePortraits[0],
      hung: true,
      wallId,
      position: [...position],
    }).floor).toBe(floor)
  }
})
test('hanging portraits belong to their wall’s floor even when rooms overlap vertically', () => {
  const portrait = {
    ...samplePortraits[0],
    hung: true,
    wallId: 'oculus-north',
    position: [0, 0.1, -24] as [number, number, number],
  }
  expect(minimapPortrait(portrait).floor).toBe('lower')
  expect(minimapPortrait({
    ...portrait,
    wallId: 'lobby-north',
  }).floor).toBe('base')
})
test('Moonfall’s upper map follows the first flight to the middle of the curved landing', () => {
  expect(minimapRooms.filter(room => room.id === 'moonfall').map(room => room.floor)).toEqual(['lower', 'base'])
  const [upper, lower] = stairFlights
  for (const {position: [x, , z], top} of upper.blocks) {
    expect(positionFloor('moonfall', eye([x, top, z]))).toBe('base')
  }
  const [x, y, z] = stairTurn.position
  expect(positionFloor('moonfall', eye([x, y, z - 0.1]))).toBe('base')
  expect(positionFloor('moonfall', eye([x, y, z + 0.1]))).toBe('lower')
  // The hall and the return flight belong to the lower map.
  expect(positionFloor('moonfall', eye([lowerGallery.moonfall.center[0], lowerGallery.floorY, lowerGallery.moonfall.center[1]]))).toBe('lower')
  expect(positionFloor('moonfall', eye(lower.start))).toBe('lower')
})
test('the Corridor stays on the lower map until the flight crosses the same west cut as the Bastion’s upper hairpin', () => {
  expect(minimapRooms.filter(room => room.id === 'corridor').map(room => room.floor)).toEqual(['lower', 'base'])
  const westCut = minimapRooms.find(room => room.id === 'bastion' && room.floor === 'base')!.frame[0]
  expect(minimapRooms.find(room => room.id === 'corridor' && room.floor === 'base')!.frame[0]).toBeCloseTo(westCut, 6)
  for (const {position: [x, , z], top} of corridorStairs.blocks) {
    expect(positionFloor('corridor', eye([x, top, z]))).toBe(x < westCut ? 'lower' : 'base')
  }
  const [landingX, landingZ] = corridorLanding.path[1]
  expect(positionFloor('corridor', eye([landingX, corridorLanding.floorY, landingZ]))).toBe('base')
  expect(positionFloor('corridor', eye(slopGallery.room('corridor').spawn.position))).toBe('lower')
})
test('the Bastion shows on the lower floor up to the apex of its western hairpin and its climb to the Forge from there on the base floor', () => {
  const drawings = minimapRooms.filter(room => room.id === 'bastion')
  expect(drawings.map(room => room.floor)).toEqual(['lower', 'base'])
  const [apexX, apexZ] = climbApex.point
  // In the mouth under the run north, on the hairpin’s west leg and just short of the apex, then just past it, up the east leg and along the run north over the mouth.
  for (const [position, floor] of [
    [[-15, -3.9, -24], 'lower'],
    [[-22.3, -3.9, -24], 'lower'],
    [[-28.3, -3, -16], 'lower'],
    [[apexX - 0.3, -2, apexZ], 'lower'],
    [[apexX + 0.3, -1.9, apexZ], 'base'],
    [[-22.3, -0.5, -16], 'base'],
    [[-22.3, 0, -24], 'base'],
    [[-22.3, 0, -30], 'base'],
  ] as const) {
    const at = eye(position)
    expect(slopGallery.roomAt(at)?.id).toBe('bastion')
    expect(positionFloor('bastion', at)).toBe(floor)
  }
  expect(positionFloor('bastion', eye(slopGallery.room('bastion').spawn.position))).toBe('lower')
})
test('the upper floor shows the Lobby’s balcony and the Salon’s mezzanine over the rooms’ drawings on the base floor, and the Hallway', () => {
  expect(minimapRooms.filter(room => room.floor === 'upper').map(room => room.id)).toEqual(['lobby', 'hallway', 'salon'])
  expect(minimapRooms.filter(room => room.id === 'lobby').map(room => room.floor)).toEqual(['base', 'upper'])
  expect(minimapRooms.filter(room => room.id === 'hallway').map(room => room.floor)).toEqual(['upper', 'base'])
  // The Lobby’s floor, under the balcony too, and the balcony’s walks.
  const {floorY: deckY, innerX, innerZ, outerX} = lobbyBalcony
  const walkX = (innerX + outerX) / 2
  for (const [position, floor] of [
    [[0, 0, -12], 'base'],
    [[7, 0, -12], 'base'],
    [[-7, 0, 4], 'base'],
    [[walkX, deckY, -12], 'upper'],
    [[-walkX, deckY, -30], 'upper'],
    [[0, deckY, (innerZ + lobby.southZ) / 2], 'upper'],
  ] as const) {
    expect(slopGallery.roomAt(eye(position))?.id).toBe('lobby')
    expect(positionFloor('lobby', eye(position))).toBe(floor)
  }
  // Flying over the nave as high as the balcony stays over the base floor, and so does flying over the Salon’s well.
  expect(positionFloor('lobby', eye([0, deckY, -12]))).toBe('base')
  for (const [position, floor] of [
    [[10, 0, -24], 'base'],
    [[10, deckY, -24], 'upper'],
    [[14, deckY, -17], 'upper'],
    [[14, deckY, -24], 'base'],
  ] as const) {
    expect(slopGallery.roomAt(eye(position))?.id).toBe('salon')
    expect(positionFloor('salon', eye(position))).toBe(floor)
  }
})
test('the Hallway shows on the upper floor all the way down to the landing at the head of the solar flight, which shows on the base floor up to its last tread, also under the landing at the crossing’s head', () => {
  const {solar, ...upperFlights} = hallwayStairs
  for (const part of Object.values(hallwayFloors)) {
    const at = eye([part.center[0], part.floorY, part.center[1]])
    expect(slopGallery.roomAt(at)?.id).toBe('hallway')
    expect(positionFloor('hallway', at)).toBe('upper')
  }
  for (const flight of Object.values(upperFlights)) {
    for (const {position: [x, , z], top} of flight.blocks) {
      expect(positionFloor('hallway', eye([x, top, z]))).toBe('upper')
    }
  }
  for (const {position: [x, , z], top} of solar.blocks) {
    const at = eye([x, top, z])
    expect(slopGallery.roomAt(at)?.id).toBe('hallway')
    expect(positionFloor('hallway', at)).toBe('base')
  }
  // Its drawing there runs from the doorway of the Antechamber’s hall to the arch.
  const {frame: [x, z, width, depth]} = minimapRooms.find(room => room.id === 'hallway' && room.floor === 'base')!
  for (const [edge, expected] of [[x + width / 2, solar.start[0]], [width, solar.width], [z, solar.end[2]], [z + depth, solar.start[2]]]) {
    expect(edge).toBeCloseTo(expected, 6)
  }
})
test('portrait markers take their length and depth from the framed work hanging, with a readable thickness out of its back', () => {
  const portrait = {
    ...samplePortraits[8],
    frame: 'florentine' as const,
    position: [3, 2, -4] as [number, number, number],
    rotation: 0,
  }
  const frame = portraitFrame(portrait.frame)
  const marker = minimapPortrait(portrait)
  expect(marker.width).toBeCloseTo(portrait.width + frame.reach * 2)
  expect(marker.depth).toBeCloseTo(frame.depth)
  expect(marker.thickness).toBe(portraitMarkerMinimumThickness)
  expect(marker.thickness).toBeGreaterThan(marker.depth)
  // Facing south, its back edge stays where the frame’s back lies behind its middle.
  expect(marker.center[0]).toBeCloseTo(portrait.position[0])
  expect(marker.center[1] - marker.thickness / 2).toBeCloseTo(portrait.position[2] + frame.front - frame.depth)
  expect(marker.angle).toBeCloseTo(0)
  expect(marker.tone).toBe('untouched')
})
test.each([
  [0, 0],
  [Math.PI / 2, -90],
  [-Math.PI / 2, 90],
  [Math.PI, -180],
  [Math.PI / 4, -45],
  [-Math.PI / 4, 45],
] as const)('a work hanging at %f radians turns its marker to %d degrees and grows toward where it faces', (rotation, degrees) => {
  const portrait = {
    ...samplePortraits[0],
    position: [1, 2, 2] as [number, number, number],
    rotation,
  }
  const frame = portraitFrame(portrait.frame)
  const marker = minimapPortrait(portrait)
  const out = frame.front - frame.depth + marker.thickness / 2
  expect(marker.angle).toBeCloseTo(degrees)
  expect(marker.center[0]).toBeCloseTo(portrait.position[0] + Math.sin(rotation) * out)
  expect(marker.center[1]).toBeCloseTo(portrait.position[2] + Math.cos(rotation) * out)
})
test('a loose work lying flat keeps its hanging marker size, centered on it and turned with its width', () => {
  const portrait = {
    ...samplePortraits[8],
    hung: false,
    orientation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] as [number, number, number, number],
    position: [1, 0.2, 2] as [number, number, number],
    rotation: 0,
    wallId: undefined,
  }
  const hanging = minimapPortrait({
    ...portrait,
    hung: true,
    orientation: undefined,
  })
  const marker = minimapPortrait(portrait)
  expect(marker.width).toBeCloseTo(hanging.width)
  expect(marker.thickness).toBeCloseTo(hanging.thickness)
  expect(marker.angle).toBeCloseTo(0)
  expect(marker.center[0]).toBeCloseTo(portrait.position[0])
  expect(marker.center[1]).toBeCloseTo(portrait.position[2])
})
test.each([
  [{}, 'untouched'],
  [{interacted: true}, 'interacted'],
  [{imported: true}, 'imported'],
  [{
    imported: true,
    interacted: true,
  }, 'imported'],
] as const)('a work that is %j fills its marker as %s', (flags, tone) => {
  expect(minimapPortrait({
    ...samplePortraits[0],
    ...flags,
  }).tone).toBe(tone)
})
test('marking a work interacted changes only that work and only once', () => {
  const previous = {...useGallery.getState()}
  const portrait = {...samplePortraits[0]}
  useGallery.setState({portraits: [portrait]})
  try {
    markPortraitInteracted('prop-orb-spook')
    expect(useGallery.getState().portraits).toEqual([portrait])
    markPortraitInteracted(portrait.id)
    const marked = useGallery.getState().portraits
    expect(marked[0].interacted).toBe(true)
    markPortraitInteracted(portrait.id)
    expect(useGallery.getState().portraits).toBe(marked)
  } finally {
    useGallery.setState(previous)
  }
})
test('grabbing a work marks it interacted, by its name plate too', () => {
  const previous = {...useGallery.getState()}
  const portrait = {...samplePortraits[0]}
  useGallery.setState({
    active: portrait.id,
    activeLabel: portrait.id,
    held: null,
    portraits: [portrait],
    sound: false,
  })
  try {
    createGrabController({} as never, {current: null}).grab()
    expect(useGallery.getState().held).toBe(portrait.id)
    expect(useGallery.getState().portraits[0].interacted).toBe(true)
  } finally {
    useGallery.setState(previous)
  }
})
test('portrait markers follow rigid bodies instead of the positions in the store', () => {
  const portrait = {
    ...samplePortraits[0],
    id: 'minimap-test',
    hung: false,
  }
  const physical: {
    x: number
    y: number
    z: number
  } = {
    x: lowerGallery.oculus.center[0],
    y: lowerGallery.floorY + 1,
    z: lowerGallery.oculus.center[1],
  }
  let turned = {
    x: 0,
    y: 0,
    z: 0,
    w: 1,
  }
  portraitObjects.set(portrait.id, Object.assign(Object.create(null) as PortraitObject, {
    body: {
      translation: () => physical,
      rotation: () => turned,
    },
  }))
  try {
    const frame = portraitFrame(portrait.frame)
    const out = frame.front - frame.depth + portraitMarkerMinimumThickness / 2
    const marker = minimapPortrait(portrait)
    expect(marker.position).toEqual([physical.x, physical.y, physical.z])
    expect(marker.floor).toBe('lower')
    expect(marker.angle).toBeCloseTo(0)
    expect(marker.center[0]).toBeCloseTo(physical.x)
    expect(marker.center[1]).toBeCloseTo(physical.z + out)
    expect(marker.width).toBeCloseTo(portrait.width + frame.reach * 2)
    expect(marker.depth).toBeCloseTo(frame.depth)
    expect(marker.thickness).toBe(portraitMarkerMinimumThickness)
    expect(marker.tone).toBe('untouched')
    physical.x = 2
    turned = {
      x: 0,
      y: Math.SQRT1_2,
      z: 0,
      w: Math.SQRT1_2,
    }
    const moved = minimapPortrait(portrait)
    expect(moved.position).toEqual([2, physical.y, physical.z])
    expect(moved.angle).toBeCloseTo(-90)
    expect(moved.center[0]).toBeCloseTo(2 + out)
    expect(moved.center[1]).toBeCloseTo(physical.z)
  } finally {
    portraitObjects.delete(portrait.id)
  }
})
