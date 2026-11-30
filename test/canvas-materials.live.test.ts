import {expect, test} from 'bun:test'

import {waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames, waitForGallery} from '../scripts/lib/headlessGallery.ts'

const additions = ['cyanotype', 'needlepoint', 'embossed', 'woodblock', 'stained-glass'] as const
test.skipIf(Bun.env.LIVE_TEST !== 'true')('the five finishes render native portraits in Fast and Heavy', async () => {
  for (const graphics of ['fast', 'heavy']) {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      seed: '0',
      room: 'studio',
      portraits: '1',
      graphics,
      fov: '40',
      frozen_time: '0',
      stream_budget: 'false',
      warmup_scale: 'false',
      width: '800',
      height: '450',
    })
    await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-canvas-materials'})
    const {page} = gallery
    const errors: Array<string> = []
    page.on('pageerror', error => errors.push(String(error)))
    page.on('console', message => {
      if (message.type() === 'error') {
        errors.push(message.text())
      }
    })
    const shot = async () => {
      await page.evaluate(() => globalThis.slopGallery!.fly!({
        position: [4, 2, 1.35],
        rotation: [0, 0, 0],
        fov: 40,
      }))
      await waitForFrames(page, 4)
      await waitForLoadingItems(page)
      await waitForFrames(page, 4)
      const encoded = await page.evaluate(async () => {
        const {pixels} = await globalThis.slopGallery!.capturePixels!()
        const bytes = new Uint8Array(pixels.buffer)
        return bytes.toBase64()
      })
      return Uint8Array.fromBase64(encoded)
    }
    const flat = await shot()
    const url = new URL(page.url())
    for (const id of additions) {
      url.searchParams.set('canvas_material', id)
      await page.goto(url.href, {waitUntil: 'domcontentloaded'})
      await waitForGallery(page)
      const finished = await shot()
      expect(finished.length).toBe(flat.length)
      // A black or failed material, or the flat portrait accidentally rendered instead, must not pass.
      let difference = 0
      let brightness = 0
      for (let index = 0; index < flat.length; index += 4) {
        for (let channel = 0; channel < 3; channel++) {
          difference += Math.abs(finished[index + channel] - flat[index + channel])
          brightness += finished[index + channel]
        }
      }
      const channels = flat.length / 4 * 3
      expect([graphics, id, brightness / channels > 20]).toEqual([graphics, id, true])
      expect([graphics, id, difference / channels > 1]).toEqual([graphics, id, true])
    }
    expect(errors).toEqual([])
  }
}, 600_000)
