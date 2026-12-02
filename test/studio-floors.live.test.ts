import type {WorldAnalysis} from '../src/lib/webmcp/analyzeWorld.ts'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {studioFloorStudies} from '../src/rooms/studio/floorStudies.ts'
import {floorStudyIds} from './fixtures/studioFloorStudies.ts'

async function mountFloor(page: Page, floor: keyof typeof studioFloorStudies) {
  await callWebmcpTool(page, 'set_world_tuning', {values: {studio: {floor}}})
  // The selector changes before the import resolves. Wait for the material on the slab.
  const deadline = Date.now() + 30_000
  for (;;) {
    const {rooms} = await callWebmcpTool(page, 'analyze_world') as WorldAnalysis
    const mesh = rooms.studio.meshes.find(({path}) => path.endsWith('/studio-floor'))
    if (mesh?.material === studioFloorStudies[floor].title) {
      expect(mesh.triangles).toBe(2)
      break
    }
    expect(Date.now(), `waiting for ${floor}`).toBeLessThan(deadline)
    await waitForFrames(page, 1)
  }
  await waitForFrames(page, 2)
  await waitForLoadingItems(page)
}
test.skipIf(Bun.env.LIVE_TEST !== 'true')('the Studio’s floor studies each draw a distinct, repeatable pattern when selected live', async () => {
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
  for (const floor of [...floorStudyIds, ...floorStudyIds]) {
    await mountFloor(page, floor)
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
  expect(distinct.size).toBe(floorStudyIds.length)
}, 180_000)
for (const graphics of ['fast', 'heavy']) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`the Studio switches and draws all floor studies in ${graphics} graphics without reloading`, async () => {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      room: 'studio',
      seed: '0',
      graphics,
      development: 'true',
      portraits: '0',
      warmup_scale: 'false',
      width: '720',
      height: '480',
    })
    await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-studio-floors'})
    const {page} = gallery
    const errors: Array<string> = []
    page.on('pageerror', error => errors.push(String(error)))
    page.on('console', message => {
      if (message.type() === 'error' || /device lost|error while parsing wgsl|invalid shader|validation error/iu.test(message.text())) {
        errors.push(message.text())
      }
    })
    await page.evaluate(() => globalThis.slopGallery!.fly!({
      position: [4, 1.25, 4.8],
      rotation: [-1.2, 0.3, 0],
      fov: 50,
    }))
    const started = await page.evaluate(() => performance.timeOrigin)
    for (const floor of floorStudyIds) {
      await mountFloor(page, floor)
      await waitForFrames(page, 10)
      const {nonBlackFraction, meanLuminance} = await page.evaluate(async () => {
        const frame = await globalThis.slopGallery!.captureFrame!()
        return {
          nonBlackFraction: frame.nonBlackFraction,
          meanLuminance: frame.meanLuminance,
        }
      })
      expect(nonBlackFraction, floor).toBeGreaterThan(0.95)
      expect(meanLuminance, floor).toBeGreaterThan(15)
      expect(meanLuminance, floor).toBeLessThan(245)
    }
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(started)
    expect(errors).toEqual([])
  }, 180_000)
}
