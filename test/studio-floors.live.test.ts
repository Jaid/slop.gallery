import type {WorldAnalysis} from '../src/lib/webmcp/analyzeWorld.ts'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {studioFloors} from '../src/rooms/studio/finishes.ts'

const finishes = ['windrose', 'tatami', 'treadplate', 'onyx', 'fan-setts'] as const
test.skipIf(Bun.env.LIVE_TEST !== 'true')('the Studio’s five floor studies each draw a distinct, repeatable pattern when selected live', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    room: 'studio',
    seed: '0',
    graphics: 'fast',
    development: 'true',
    // No lighting, mirror, temporal effects or UI in the readback; every pixel comes from the selected finish.
    albedo: 'true',
    width: '384',
    height: '320',
  })
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-studio-floors'})
  const {page} = gallery
  await page.evaluate(() => globalThis.slopGallery!.fly!({
    position: [4, 2.6, 4],
    rotation: [-Math.PI / 2, 0, 0],
    fov: 64,
  }))
  const prints = new Map<string, string>
  for (const floor of [...finishes, ...finishes]) {
    await callWebmcpTool(page, 'set_world_tuning', {values: {studio: {floor}}})
    // The tuning changes before the lazy import resolves. Wait for the actual floor mesh, not the selector’s value.
    const deadline = Date.now() + 30_000
    for (;;) {
      const {rooms} = await callWebmcpTool(page, 'analyze_world') as WorldAnalysis
      if (rooms.studio.meshes.some(mesh => mesh.path.endsWith('/studio-floor') && mesh.material === studioFloors[floor].title)) {
        break
      }
      expect(Date.now(), `waiting for ${floor}`).toBeLessThan(deadline)
      await waitForFrames(page, 1)
    }
    await waitForFrames(page, 2)
    await waitForLoadingItems(page)
    // A readback can request a render pipeline of its own. The slab is plain until the finish draws there too.
    const printed = await page.waitForFunction(async () => {
      const {pixels} = await globalThis.slopGallery!.capturePixels!()
      const red = pixels.filter((_, i) => i % 4 === 0).toSorted()
      if (red[Math.floor(red.length * 0.98)] - red[Math.floor(red.length * 0.02)] <= 8) {
        return false
      }
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels))
      return hash.toHex()
    }, {timeout: 30_000})
    const digest = await printed.jsonValue() as string
    if (prints.has(floor)) {
      expect(digest, floor).toBe(prints.get(floor)!)
    }
    prints.set(floor, digest)
  }
  const distinct = new Set(prints.values())
  expect(distinct.size).toBe(finishes.length)
}, 180_000)
