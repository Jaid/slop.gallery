import type {PortraitDump} from '../src/lib/webmcp/dumpPortraits.ts'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames, waitForGallery} from '../scripts/lib/headlessGallery.ts'
import {orbs} from '../src/orbs/index.ts'

for (const graphics of ['fast', 'heavy']) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`all seven orb finishes draw a distinct portrait in ${graphics} WebGPU`, async () => {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      development: 'true',
      fade: 'false',
      frame: 'classic',
      frozen_time: '0',
      graphics,
      height: '600',
      portraits: '1',
      room: 'studio',
      seed: '0',
      warmup_scale: 'false',
      width: '840',
    })
    await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-orb-canvas'})
    const {page} = gallery
    const errors: Array<string> = []
    page.on('pageerror', error => errors.push(String(error)))
    page.on('console', message => {
      if (message.type() === 'error' || message.type() === 'warn' && /gpu|wgsl/iu.test(message.text())) {
        errors.push(message.text())
      }
    })
    const base = new URL(page.url())
    const capture = async () => {
      await callWebmcpTool(page, 'set_world_tuning', {values: {studio: {
        ambient: 0.36,
        hemisphere: 0.54,
        lightShafts: 0,
        mirror: 0,
        primaryLampStrength: 30,
        secondaryLampStrength: 0,
      }}})
      await page.evaluate(() => globalThis.slopGallery!.fly!({
        position: [5.75, 2, 1.36],
        rotation: [0, 0.96, 0],
        fov: 40,
      }))
      await waitForFrames(page, 8)
      await waitForLoadingItems(page)
      return page.evaluate(async () => {
        const {height, pixels, width} = await globalThis.slopGallery!.capturePixels!()
        const rgb: Array<number> = []
        // Sample only the middle of the work, away from the frame, not the room lighting around it.
        for (let y = Math.floor(height * 0.31); y < height * 0.69; y += 3) {
          for (let x = Math.floor(width * 0.37); x < width * 0.63; x += 3) {
            const offset = (y * width + x) * 4
            rgb.push(pixels[offset], pixels[offset + 1], pixels[offset + 2])
          }
        }
        return rgb
      })
    }
    const previous = new Map<string, Array<number>>([['flat image', await capture()]])
    for (const {canvasMaterial} of orbs) {
      const url = new URL(base)
      url.searchParams.set('canvas_material', canvasMaterial)
      await page.goto(url.href, {waitUntil: 'domcontentloaded'})
      await waitForGallery(page)
      const [work] = await callWebmcpTool(page, 'dump_portraits') as Array<PortraitDump>
      expect(work).toMatchObject({
        id: 'chicken',
        canvasMaterial,
      })
      const rgb = await capture()
      expect(rgb.filter(channel => channel > 8).length / rgb.length, canvasMaterial).toBeGreaterThan(0.9)
      for (const [material, other] of previous) {
        const difference = rgb.reduce((sum, channel, index) => sum + Math.abs(channel - other[index]), 0) / rgb.length
        expect(difference, `${canvasMaterial} vs. ${material}`).toBeGreaterThan(0.8)
      }
      previous.set(canvasMaterial, rgb)
    }
    if (graphics === 'fast') {
      // In albedo inspection, the crystal exposes the same original print, not its black specular-only base.
      const albedo = new URL(base)
      albedo.searchParams.set('albedo', 'true')
      await page.goto(albedo.href, {waitUntil: 'domcontentloaded'})
      await waitForGallery(page)
      const flat = await capture()
      expect(flat.some(channel => channel > 8)).toBe(true)
      albedo.searchParams.set('canvas_material', 'clear-crystal')
      await page.goto(albedo.href, {waitUntil: 'domcontentloaded'})
      await waitForGallery(page)
      const crystal = await capture()
      expect(crystal).toEqual(flat)
    }
    expect(errors).toEqual([])
  }, 180_000)
}
