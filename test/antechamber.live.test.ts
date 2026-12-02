import {expect, test} from 'bun:test'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {stairHalls} from '../src/lib/gallery/antechamber.ts'
import {hallwayLandings, hallwayStairs} from '../src/lib/gallery/hallway.ts'
import lobby from '../src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '../src/lib/gallery/lobbyBalcony.ts'
import staircase, {stairFloorHeight} from '../src/lib/gallery/staircase.ts'

test.skipIf(Bun.env.LIVE_TEST !== 'true')('production Antechamber: walk the Hallway and Lobby balcony both ways, then descend the lunar flight into Moonfall', async () => {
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
  const {turn, elbow} = hallwayLandings
  const {entryX, floorY, northReturn} = lobbyBalcony
  const [returnX] = hallwayStairs.end
  const room = () => page.evaluate(() => globalThis.slopGallery!.snapshot!().room)
  const landing = await walk('s', turn.center[1] - 0.1)
  expect(landing.y).toBeCloseTo(turn.floorY + 0.02, 2)
  expect(await room()).toBe('hallway')
  await walk('a', returnX + 0.1)
  const upper = await walk('w', elbow.center[1] + 0.1)
  expect(upper.y).toBeCloseTo(floorY + 0.02, 2)
  expect(await room()).toBe('hallway')
  await walk('d', entryX - 0.1)
  const entrance = await walk('w', lobby.southZ - 1)
  expect(entrance.y).toBeCloseTo(floorY + 0.02, 2)
  expect(await room()).toBe('lobby')
  const north = await walk('w', (lobby.northZ + northReturn) / 2 + 0.15)
  expect(north.y).toBeCloseTo(floorY + 0.02, 2)
  const east = await walk('d', -entryX - 0.15)
  expect(east.y).toBeCloseTo(floorY + 0.02, 2)
  await walk('a', entryX + 0.2)
  await walk('s', elbow.center[1] - 0.1)
  expect(await room()).toBe('hallway')
  await walk('a', returnX + 0.1)
  const descent = await walk('s', turn.center[1] - 0.1)
  expect(descent.y).toBeCloseTo(turn.floorY + 0.02, 2)
  await walk('d', x - 0.1)
  const solar = await walk('w', z + 0.15)
  expect(solar.y).toBeCloseTo(0.02, 2)
  const lunar = await walk('d', stairHalls.east.center[0])
  expect(lunar.y).toBeCloseTo(0.02, 2)
  const feet = await walk('d', staircase.startX + 3)
  // At a nosing the capsule can still rest on the previous tread, which its trailing edge overlaps.
  expect(feet.y).toBeGreaterThanOrEqual(stairFloorHeight(feet.x, feet.z)! - 0.005)
  expect(feet.y).toBeLessThanOrEqual(stairFloorHeight(feet.x - 0.3, feet.z)! + 0.025)
  expect(await room()).toBe('moonfall')
}, 240_000)
