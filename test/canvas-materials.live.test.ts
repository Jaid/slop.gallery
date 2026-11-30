import type {PortraitAddition} from '../src/lib/webmcp/addPortrait.ts'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'

const finishes = ['cyanotype', 'marquetry', 'phosphor', 'lithophane', 'verdigris'] as const
const chart = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360">
  <defs><linearGradient id="tones"><stop stop-color="#181818"/><stop offset="1" stop-color="#eee"/></linearGradient></defs>
  <rect width="640" height="360" fill="url(#tones)"/>
</svg>`
const image = `data:image/svg+xml,${encodeURIComponent(chart)}`
// A center crop of the image plane, clear of the frame, background and placard.
const capturePrint = (page: Page) => page.evaluate(async () => {
  const {pixels, width, height} = await globalThis.slopGallery!.capturePixels!()
  const rgb: Array<number> = []
  for (let y = height / 2 - 60; y < height / 2 + 60; y += 2) {
    for (let x = width / 2 - 160; x < width / 2 + 160; x += 2) {
      const at = (y * width + x) * 4
      rgb.push(pixels[at], pixels[at + 1], pixels[at + 2])
    }
  }
  return rgb
})
const meanDifference = (a: Array<number>, b: Array<number>) => a.reduce((sum, channel, i) => sum + Math.abs(channel - b[i]), 0) / a.length
test.skipIf(Bun.env.LIVE_TEST !== 'true')('the five canvas finishes prepare and draw distinct images on imported works', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    seed: '0',
    room: 'studio',
    graphics: 'fast',
    portraits: '0',
    frozen_time: '0',
    warmup_scale: 'false',
    width: '800',
    height: '500',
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
  await page.evaluate(() => globalThis.slopGallery!.fly!({
    position: [4, 2, 2.6],
    rotation: [0, 0, 0],
    fov: 24,
  }))
  const [slot] = await callWebmcpTool(page, 'dump_portrait_slots') as Array<{id: string}>
  const renders: Array<Array<number>> = []
  for (const id of [undefined, ...finishes]) {
    if (id) {
      expect(await callWebmcpTool(page, 'load_canvas_material', {id})).toMatchObject({
        canvasMaterial: id,
        queued: true,
      })
      await waitForLoadingItems(page)
      expect(await callWebmcpTool(page, 'load_canvas_material', {id})).toMatchObject({done: true})
    }
    const portrait = await callWebmcpTool(page, 'add_portrait', {
      image,
      target: {slot: slot.id},
      frame: 'whistler',
      canvas_material: id,
    }) as PortraitAddition
    expect(portrait.hung).toBe(true)
    expect(portrait.canvasMaterial).toBe(id)
    await waitForFrames(page, 4)
    await waitForLoadingItems(page)
    const pixels = await capturePrint(page)
    expect(Math.max(...pixels), id).toBeGreaterThan(100)
    for (const previous of renders) {
      expect(meanDifference(pixels, previous), id).toBeGreaterThan(5)
    }
    renders.push(pixels)
  }
  expect(errors).toEqual([])
}, 180_000)
