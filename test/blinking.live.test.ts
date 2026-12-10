import type {PortraitAddition} from '../src/lib/webmcp/addPortrait.ts'
import type {PortraitDump} from '../src/lib/webmcp/dumpPortraits.ts'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {callWebmcpTool} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {canvasMaterials} from '../src/canvas_materials/index.ts'

/** the picture’s size in pixels, 3:1 */
const picture = {
  width: 600,
  height: 200,
}
/** where the picture’s bulbs lie, along a string across its middle, and how large they are, in its pixels */
const bulbs = [75, 165, 255, 345, 435, 525].map(x => ({
  x,
  y: 100,
}))
const radius = 22
/** the frame area the works hang at, in cm², and the camera’s distance from them and vertical field of view in degrees */
const area = 3000
const distance = 3.2
const fov = 23
const view = {
  width: 640,
  height: 480,
}
const period = canvasMaterials.blinking.period
/** Paints the test picture and its light map in the page, as blob URLs: switched-off bulbs of pale glass outlined in black on a night sky, strung on a gray wire, and the bulbs in six colors on transparency. */
const paintTestImages = (page: Page) => page.evaluate(async ({chain, height, size, width}) => {
  /** a PNG of discs on a background, each at a bulb with its color and its radius */
  const paint = async (background: string | undefined, discs: Array<{
    color: string
    radius: number
  }>) => {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')!
    if (background) {
      context.fillStyle = background
      context.fillRect(0, 0, width, height)
      context.fillStyle = 'rgb(70 70 70)'
      context.fillRect(0, chain[0].y - 1, width, 2)
    }
    for (const {color, radius: reach} of discs) {
      for (const [index, {x, y}] of chain.entries()) {
        context.fillStyle = color.split(' | ')[index] ?? color
        context.beginPath()
        context.arc(x, y, reach, 0, Math.PI * 2)
        context.fill()
      }
    }
    return URL.createObjectURL(await canvas.convertToBlob({type: 'image/png'}))
  }
  return {
    image: await paint('rgb(30 30 50)', [
      {
        color: 'rgb(0 0 0)',
        radius: size + 3,
      },
      {
        color: 'rgb(90 90 100)',
        radius: size,
      },
    ]),
    lightMap: await paint(undefined, [{
      color: '#ff2010 | #20ff30 | #3050ff | #ffd020 | #ff30e0 | #20f0ff',
      radius: size - 1,
    }]),
  }
}, {
  ...picture,
  chain: bulbs,
  size: radius,
})
test.skipIf(Bun.env.LIVE_TEST !== 'true')('a work on the blinking canvas material lights its bulbs in two strings taking turns, from the light map it came with, and leaves the rest of its image as it shows flat', async () => {
  // Under ?frozen_time, every shader’s clock stands still: at a quarter of the period string A is lit and B out, at three quarters the other way round.
  const lit: Array<Array<number>> = []
  for (const frozen of [period / 4, period * 3 / 4]) {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      seed: '0',
      room: 'studio',
      graphics: 'fast',
      width: String(view.width),
      height: String(view.height),
      warmup_scale: 'false',
      frozen_time: String(frozen),
    })
    await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-blinking'})
    const {page} = gallery
    const errors: Array<string> = []
    page.on('pageerror', error => errors.push(String(error)))
    page.on('console', message => {
      if (message.type() === 'error') {
        errors.push(message.text())
      }
    })
    expect(await callWebmcpTool(page, 'load_canvas_material', {id: 'blinking'})).toMatchObject({canvasMaterial: 'blinking'})
    const {image, lightMap} = await paintTestImages(page)
    const hang = async (x: number, blinking: boolean) => await callWebmcpTool(page, 'add_portrait', {
      image,
      ...blinking ? {
        light_map: lightMap,
        canvas_material: 'blinking',
      } : {},
      target: {
        wall_id: 'studio-north',
        position: {
          x,
          y: 2,
        },
      },
      frame: 'whistler',
      size: area,
    }) as PortraitAddition
    const flat = await hang(-1.8, false)
    const blinking = await hang(1.8, true)
    expect(blinking).toMatchObject({
      canvasMaterial: 'blinking',
      lightMap: true,
    })
    const dumped = await callWebmcpTool(page, 'dump_portraits') as Array<PortraitDump>
    expect(dumped.find(work => work.id === blinking.id)).toHaveProperty('lightMap', true)
    expect(dumped.find(work => work.id === flat.id)).not.toHaveProperty('lightMap')
    // Its light map is read by now, which wait_for_loading waits for along with the pipelines.
    await callWebmcpTool(page, 'wait_for_loading', {timeout: 60})
    /** The mean of every channel of the 3 × 3 pixels round the middle of each bulb and of each gap between two, as the camera sees the work head-on from 3.2 m. */
    const sample = async ({height, position: [x, y, z], rotation, width}: PortraitAddition) => {
      await page.evaluate(camera => globalThis.slopGallery!.fly!(camera), {
        position: [x + distance * Math.sin(rotation), y, z + distance * Math.cos(rotation)] as [number, number, number],
        rotation: [0, rotation, 0] as [number, number, number],
        fov,
      })
      await waitForFrames(page, 4)
      await callWebmcpTool(page, 'wait_for_loading', {timeout: 60})
      const halfHeight = distance * Math.tan(fov / 2 * Math.PI / 180)
      const halfWidth = halfHeight * view.width / view.height
      const spots = [...bulbs, ...bulbs.slice(1).map((bulb, index) => ({
        x: (bulb.x + bulbs[index].x) / 2,
        y: bulb.y,
      }))].map(spot => ({
        x: Math.round(view.width / 2 * (1 + (spot.x / picture.width - 0.5) * width / halfWidth)),
        y: Math.round(view.height / 2 * (1 - (0.5 - spot.y / picture.height) * height / halfHeight)),
      }))
      return page.evaluate(async points => {
        const {pixels, width: columns} = await globalThis.slopGallery!.capturePixels!()
        return points.map(point => {
          let sum = 0
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const index = ((point.y + dy) * columns + point.x + dx) * 4
              sum += pixels[index] + pixels[index + 1] + pixels[index + 2]
            }
          }
          return sum / 27
        })
      }, spots)
    }
    const shown = await sample(flat)
    const blinked = await sample(blinking)
    // how much brighter each bulb and gap is than on the flat work
    const brighter = blinked.map((level, index) => level - shown[index])
    lit.push(brighter)
    expect(errors).toEqual([])
  }
  const [first, second] = lit
  for (const index of bulbs.keys()) {
    // The first bulb starts string A, and neighbors take turns.
    const [on, off] = index % 2 ? [second, first] : [first, second]
    expect(on[index], `bulb ${index} lit`).toBeGreaterThan(80)
    expect(Math.abs(off[index]), `bulb ${index} off`).toBeLessThan(6)
  }
  // Between two bulbs, one of them is always lit, and its glow brightens the night sky there.
  for (const brighter of lit) {
    for (const gap of brighter.slice(bulbs.length)) {
      expect(gap).toBeGreaterThan(1)
      expect(gap).toBeLessThan(80)
    }
  }
}, 240_000)
