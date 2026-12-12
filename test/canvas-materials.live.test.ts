import type {CanvasMaterialId} from '../src/canvas_materials/lib/canvasMaterialIds.ts'
import type {Vec3} from '../src/lib/gallery/types.ts'
import type {PortraitAddition} from '../src/lib/webmcp/addPortrait.ts'

import {expect, test} from 'bun:test'

import {callWebmcpTool} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, serveFile, waitForFrames} from '../scripts/lib/headlessGallery.ts'

const finishes = ['repousse', 'marquetry', 'verdigris', 'linseed', 'ectoplasm', 'spirit-plate'] as const satisfies ReadonlyArray<CanvasMaterialId>
test.skipIf(Bun.env.LIVE_TEST !== 'true')('the selected canvas finishes prepare and draw distinctly in WebGPU', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    seed: '0',
    room: 'studio',
    graphics: 'fast',
    width: '640',
    height: '480',
    warmup_scale: 'false',
    frozen_time: '3',
  })
  await using image = serveFile('src/portfolios/slop_gallery/artworks/sloperator/image.jxl')
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-canvas-materials'})
  const {page} = gallery
  const errors: Array<string> = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  expect(await callWebmcpTool(page, 'dump_portraits')).toEqual([])
  for (const id of finishes) {
    expect(await callWebmcpTool(page, 'load_canvas_material', {id})).toMatchObject({canvasMaterial: id})
  }
  await callWebmcpTool(page, 'wait_for_loading', {timeout: 30})
  for (const id of finishes) {
    expect(await callWebmcpTool(page, 'load_canvas_material', {id})).toMatchObject({
      done: true,
      queued: false,
    })
  }
  // The Studio hangs nothing of its own, so every finish hangs on a spot of its own, four along the north wall and three along the south wall, far enough apart for each view to hold only one.
  const spots = [['studio-north', -2.7], ['studio-north', -0.9], ['studio-north', 0.9], ['studio-north', 2.7], ['studio-south', -1.8], ['studio-south', 0], ['studio-south', 1.8]] as const
  let hung = 0
  const imageOn = async (id?: CanvasMaterialId) => {
    const [wall, x] = spots[hung++]
    return await callWebmcpTool(page, 'add_portrait', {
      image: image.url,
      target: {
        wall_id: wall,
        position: {
          x,
          y: 2,
        },
      },
      canvas_material: id,
      frame: 'whistler',
      size: 10_000,
    }) as PortraitAddition
  }
  // A grid of actual portrait pixels, rather than a whole-scene diff in which the room could hide a failed draw.
  const sample = async ([x, y, z]: Vec3, yaw = 0) => {
    const position: Vec3 = [x + 3.2 * Math.sin(yaw), y, z + 3.2 * Math.cos(yaw)]
    await page.evaluate(camera => globalThis.slopGallery!.fly!(camera), {
      position,
      rotation: [0, yaw, 0] as Vec3,
      fov: 23,
    })
    await waitForFrames(page, 4)
    await callWebmcpTool(page, 'wait_for_loading', {timeout: 30})
    return page.evaluate(async () => {
      const {pixels, width, height} = await globalThis.slopGallery!.capturePixels!()
      const result: Array<number> = []
      for (let row = 1; row < 32; row++) {
        for (let column = 1; column < 32; column++) {
          const i = 4 * (width * Math.floor(height * (0.25 + row / 64)) + Math.floor(width * (0.3 + column / 80)))
          result.push(pixels[i], pixels[i + 1], pixels[i + 2])
        }
      }
      return result
    })
  }
  const flat = await imageOn()
  expect(flat.canvasMaterial).toBeUndefined()
  const reference = await sample(flat.position, flat.rotation)
  const seen = [reference]
  for (const id of finishes) {
    const portrait = await imageOn(id)
    expect(portrait.canvasMaterial).toBe(id)
    const pixels = await sample(portrait.position, portrait.rotation)
    expect(Math.max(...pixels)).toBeGreaterThan(80)
    expect(Math.min(...pixels)).toBeLessThan(80)
    for (const previous of seen) {
      const difference = pixels.reduce((sum, value, i) => sum + Math.abs(value - previous[i]), 0) / pixels.length
      expect(difference, id).toBeGreaterThan(5)
    }
    seen.push(pixels)
  }
  expect(errors).toEqual([])
}, 120_000)
