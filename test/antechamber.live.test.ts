import {expect, test} from 'bun:test'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {antechamberStairs, stairHalls} from '../src/lib/gallery/antechamber.ts'
import {hallwayFloors, hallwayOrigin, hallwayStairs} from '../src/lib/gallery/hallway.ts'
import lobby from '../src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '../src/lib/gallery/lobbyBalcony.ts'
import staircase, {stairFloorHeight} from '../src/lib/gallery/staircase.ts'

test.skipIf(Bun.env.LIVE_TEST !== 'true')('production Antechamber: walk up the solar flight, behind the dome and up the east flight, round the Lobby balcony and back through the other arch, down the west flight and the solar flight, then down to Moonfall', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    room: 'antechamber',
    world_reach: 'neighbors',
    seed: '0',
    graphics: 'fast',
    width: '800',
    height: '450',
  })
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-antechamber-walk'})
  const {page} = gallery
  await page.click('#enter-gallery')
  await page.waitForFunction(() => !!document.pointerLockElement)
  const [x, z] = stairHalls.west.center
  // facing north, so W walks north, S south, A west and D east
  await page.evaluate(([wx, wz]) => globalThis.slopGallery!.teleport!([wx, 1.65, wz], [0, 0, 0, 1]), [x, z])
  await waitForFrames(page, 40)
  const walk = async (key: 'a' | 'd' | 's' | 'w', destination: number) => {
    await page.keyboard.down(key)
    try {
      await page.waitForFunction((input, target) => {
        const p = globalThis.slopGallery!.player?.position
        return p && {
          a: p.x < target,
          d: p.x > target,
          s: p.z > target,
          w: p.z < target,
        }[input]
      }, {timeout: 40_000}, key, destination)
    } finally {
      await page.keyboard.up(key)
    }
    await waitForFrames(page, 25)
    const player = await page.evaluate(() => globalThis.slopGallery!.player!)
    expect(player.grounded).toBe(true)
    return player.position
  }
  expect(await page.evaluate(() => globalThis.slopGallery!.player!.position.y)).toBeCloseTo(0.02, 2)
  const room = () => page.evaluate(() => globalThis.slopGallery!.snapshot!().room)
  const {back, landing, west} = hallwayFloors
  const [footX] = antechamberStairs.start
  const halfway = await walk('s', landing.center[1] - 0.1)
  expect(halfway.y).toBeCloseTo(landing.floorY + 0.02, 2)
  expect(await room()).toBe('hallway')
  // East along the passage behind the dome to the foot of the east flight, and up it onto the east leg.
  const [doorX, deckY, doorZ] = hallwayOrigin
  const elbow = await walk('d', doorX - 0.1)
  expect(elbow.y).toBeCloseTo(back.floorY + 0.02, 2)
  const head = await walk('w', hallwayStairs.east.start[2] - 0.5)
  expect(head.y).toBeCloseTo(deckY + 0.02, 2)
  await walk('w', doorZ + 3)
  expect(await room()).toBe('hallway') // above, not in, the lunar hall
  // Out of the east arch, up the east walk to the north wall, back to the south walk and along it over the Antechamber door to the west arch.
  const north = await walk('w', lobby.northZ + 1.45)
  expect(north.y).toBeCloseTo(deckY + 0.02, 2)
  expect(await room()).toBe('lobby')
  await walk('s', lobbyBalcony.innerZ + 1)
  const overDoor = await walk('a', -doorX + 0.1)
  expect(overDoor.y).toBeCloseTo(deckY + 0.02, 2)
  expect(await room()).toBe('lobby')
  // Through the west arch into the room over the solar hall, across it to the head of the west flight, and down the flight along the Sienna to the landing.
  await walk('s', doorZ + 3)
  expect(await room()).toBe('hallway') // above, not in, the solar hall
  await walk('s', west.center[1] + 2)
  const [westX] = hallwayStairs.west.start
  const turned = await walk('a', westX + 0.1)
  expect(turned.y).toBeCloseTo(deckY + 0.02, 2)
  const foot = await walk('s', landing.center[1] - 0.1)
  expect(foot.y).toBeCloseTo(landing.floorY + 0.02, 2)
  expect(await room()).toBe('hallway')
  // Back down the solar flight into its hall, through the dome into the lunar hall and down toward Moonfall.
  await walk('d', footX - 0.1)
  const solar = await walk('w', z + 0.15)
  expect(solar.y).toBeCloseTo(0.02, 2)
  const lunar = await walk('d', stairHalls.east.center[0])
  expect(lunar.y).toBeCloseTo(0.02, 2)
  const feet = await walk('d', staircase.startX + 3)
  // At a nosing the capsule can still rest on the previous tread, which its trailing edge overlaps.
  expect(feet.y).toBeGreaterThanOrEqual(stairFloorHeight(feet.x, feet.z)! - 0.005)
  expect(feet.y).toBeLessThanOrEqual(stairFloorHeight(feet.x - 0.3, feet.z)! + 0.025)
  expect(await page.evaluate(() => globalThis.slopGallery!.snapshot!().room)).toBe('moonfall')
}, 240_000)
