import type {WorldAnalysis} from '../src/lib/webmcp/analyzeWorld.ts'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {studioWalls} from '../src/rooms/studio/finishes.ts'
import {wallStudyIds} from './fixtures/studioWallStudies.ts'

for (const graphics of ['fast', 'heavy']) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`the selected Studio finishes replace the live walls and render in ${graphics}`, async () => {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      development: 'true',
      frozen_time: '0',
      graphics,
      height: '540',
      portraits: '0',
      room: 'studio',
      seed: '0',
      warmup_scale: 'false',
      width: '800',
    })
    await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-studio-walls'})
    const {page} = gallery
    const origin = await page.evaluate(() => performance.timeOrigin)
    const tune = (studio: Record<string, unknown>) => callWebmcpTool(page, 'set_world_tuning', {values: {studio}})
    const wallMaterials = async () => {
      const {rooms, elsewhere} = await callWebmcpTool(page, 'analyze_world') as WorldAnalysis
      return [...rooms.studio.meshes, ...elsewhere.meshes].filter(({path}) => path.split('/').at(-1)?.startsWith('wall-studio-')).map(({material}) => material)
    }
    await tune({
      ambient: 0.3,
      hemisphere: 0.6,
      primaryLampColor: {
        saturation: 0,
        lightness: 100,
      },
      primaryLampStrength: 40,
      secondaryLampStrength: 0,
    })
    // The north wall fills the frame close enough for the fine relief and ceramic crazing to run.
    await page.evaluate(() => globalThis.slopGallery!.fly!({
      position: [3.48, 2, 0.43],
      rotation: [0, 0, 0],
      fov: 40,
    }))
    const captureWall = () => page.evaluate(async () => {
      const {width, height, pixels} = await globalThis.slopGallery!.capturePixels!()
      const rgb: Array<number> = []
      for (let row = 0; row < 16; row++) {
        for (let column = 0; column < 16; column++) {
          const x = Math.floor(width * (column + 0.5) / 16)
          const y = Math.floor(height * (row + 0.5) / 16)
          const offset = (y * width + x) * 4
          rgb.push(pixels[offset], pixels[offset + 1], pixels[offset + 2])
        }
      }
      return rgb
    })
    expect(await wallMaterials()).toHaveLength(4)
    await waitForLoadingItems(page)
    await waitForFrames(page, 8)
    let previous = await captureWall()
    for (const walls of wallStudyIds) {
      await tune({walls})
      let applied: Awaited<ReturnType<typeof wallMaterials>> = []
      const deadline = Date.now() + 15_000
      do {
        applied = await wallMaterials()
        if (applied.length === 4 && applied.every(material => material === studioWalls[walls].title)) {
          break
        }
        await Bun.sleep(50)
      } while (Date.now() < deadline)
      expect(applied).toEqual(Array.from({length: 4}, () => studioWalls[walls].title))
      // A mounted material may still be waiting for its asynchronous render pipeline.
      await captureWall()
      await waitForFrames(page, 2)
      await waitForLoadingItems(page)
      await waitForFrames(page, 8)
      const rgb = await captureWall()
      // Saturated glaze and indigo can have a near-black red channel even where the wall is well lit.
      const lit = rgb.filter((r, i) => i % 3 === 0 && 0.2126 * r + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2] > 4).length / (rgb.length / 3)
      const difference = rgb.reduce((sum, value, index) => sum + Math.abs(value - previous[index]), 0) / rgb.length
      expect(lit, walls).toBeGreaterThan(0.98)
      expect(difference, walls).toBeGreaterThan(8)
      previous = rgb
    }
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin)
  }, 180_000)
}
