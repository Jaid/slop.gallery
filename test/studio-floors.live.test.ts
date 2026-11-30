import type {WorldAnalysis} from '../src/lib/webmcp/analyzeWorld.ts'
import type {WorldTuningChange} from '../src/lib/webmcp/worldTuning.ts'

import {expect, test} from 'bun:test'

import {callWebmcpTool} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'

const finishes = ['chevron-oak', 'celadon-zellige', 'cosmati-mosaic', 'sisal-basketweave', 'steel-tread-plate'] as const
for (const graphics of ['fast', 'heavy']) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`the Studio switches and draws all five new floors in ${graphics} graphics without reloading`, async () => {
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
    let previous = 'cell'
    for (const floor of finishes) {
      const {changes} = await callWebmcpTool(page, 'set_world_tuning', {values: {studio: {floor}}}) as WorldTuningChange
      expect(changes).toEqual([{
        module: 'studio',
        key: 'floor',
        from: previous,
        to: floor,
      }])
      previous = floor
      // The import resolves after the tool replies. Wait for the actual mesh rather than the control’s new value.
      const deadline = Date.now() + 15_000
      for (;;) {
        const world = await callWebmcpTool(page, 'analyze_world') as WorldAnalysis
        const mesh = world.rooms.studio.meshes.find(({path}) => path.endsWith('/studio-floor'))
        if (mesh?.material === floor) {
          expect(mesh.triangles).toBe(2)
          break
        }
        if (Date.now() > deadline) {
          throw new Error(`The Studio did not mount ${floor}.`)
        }
        await waitForFrames(page, 2)
      }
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
