import {expect, test} from 'bun:test'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {antechamberLanding, stairHalls} from '../src/lib/gallery/antechamber.ts'
import lobby from '../src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '../src/lib/gallery/lobbyBalcony.ts'

test.skipIf(Bun.env.LIVE_TEST !== 'true')('production Gallery: walk from the solar hall up through the Hallway, around the Lobby balcony to the north wall', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    room: 'antechamber',
    world_reach: 'neighbors',
    seed: '0',
    graphics: 'fast',
    width: '800',
    height: '450',
  })
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-hallway-walk'})
  const {page} = gallery
  await page.click('#enter-gallery')
  await page.waitForFunction(() => !!document.pointerLockElement)
  const solar = stairHalls.west.center
  await page.evaluate(([x, z]) => globalThis.slopGallery!.teleport!([x, 1.65, z], [0, 0, 0, 1]), solar)
  await waitForFrames(page, 40)
  const player = () => page.evaluate(() => globalThis.slopGallery!.player!)
  const room = () => page.evaluate(() => globalThis.slopGallery!.snapshot!().room)
  // Facing north: W and S travel along z, A and D along x.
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
      }, {timeout: 30_000}, key, destination)
    } catch (error) {
      const stopped = await player()
      throw new Error(`Walking ${key} toward ${destination} stopped at ${JSON.stringify(stopped.position)}.`, {cause: error})
    } finally {
      await page.keyboard.up(key)
    }
    await waitForFrames(page, 25)
    const state = await player()
    expect(state.grounded).toBe(true)
    return state.position
  }
  const landing = await walk('s', antechamberLanding.center[1] - 0.18)
  expect(landing.y).toBeCloseTo(antechamberLanding.floorY + 0.02, 2)
  expect(await room()).toBe('hallway')
  const hall = await walk('d', lobbyBalcony.entrance.x - 0.17)
  expect(hall.y).toBeCloseTo(lobbyBalcony.floorY + 0.02, 2)
  expect(await room()).toBe('hallway')
  const threshold = await walk('w', lobby.southZ - 0.8)
  expect(threshold.y).toBeCloseTo(hall.y, 2)
  expect(await room()).toBe('lobby')
  const farEnd = await walk('w', lobby.northZ + 0.9)
  expect(farEnd.y).toBeCloseTo(hall.y, 2)
  const aboveEntrance = await walk('a', 0.15)
  expect(Math.abs(aboveEntrance.x)).toBeLessThan(0.35)
  expect(aboveEntrance.y).toBeCloseTo(hall.y, 2)
  // Walking directly into the guard from the north end can’t fall into the open well.
  await page.keyboard.down('s')
  try {
    await waitForFrames(page, 110)
  } finally {
    await page.keyboard.up('s')
  }
  const atGuard = await player()
  expect(atGuard.grounded).toBe(true)
  expect(atGuard.position.y).toBeCloseTo(hall.y, 2)
  const northEdge = (lobby.southZ + lobby.northZ) / 2 - lobbyBalcony.well.halfLength
  expect(atGuard.position.z).toBeLessThan(northEdge - 0.2)
  expect(atGuard.position.z).toBeGreaterThan(northEdge - 0.8)
}, 180_000)
