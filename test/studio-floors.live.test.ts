import type {WorldAnalysis} from '../src/lib/webmcp/analyzeWorld.ts'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {studioFloorStudies, studioParquets} from '../src/rooms/studio/floorStudies.ts'

const floors = {
  ...studioFloorStudies,
  ...studioParquets,
}
async function mountFloor(page: Page, floor: string, title: string) {
  await callWebmcpTool(page, 'set_world_tuning', {values: {studio: {floor}}})
  // The selector changes before the import resolves. Wait for the material on the slab.
  const deadline = Date.now() + 30_000
  for (;;) {
    const {rooms} = await callWebmcpTool(page, 'analyze_world') as WorldAnalysis
    const mesh = rooms.studio.meshes.find(({path}) => path.endsWith('/studio-floor'))
    if (mesh?.material === title) {
      expect(mesh.triangles).toBe(2)
      break
    }
    expect(Date.now(), `waiting for ${floor}`).toBeLessThan(deadline)
    await waitForFrames(page, 1)
  }
  await waitForFrames(page, 2)
  await waitForLoadingItems(page)
}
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
    for (const [floor, {title}] of Object.entries(floors)) {
      await mountFloor(page, floor, title)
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
