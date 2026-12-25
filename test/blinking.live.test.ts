import type {PortraitAddition} from '../src/lib/webmcp/addPortrait.ts'
import type {PortraitDump} from '../src/lib/webmcp/dumpPortraits.ts'
import type {Vec3} from 'math'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {callWebmcpTool} from 'capture-session/script'
import {degreesToRadians, vec3} from 'math'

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
/** the colors the light map draws the bulbs in, in their order */
const colors: ReadonlyArray<Vec3> = [[255, 32, 16], [32, 255, 48], [48, 80, 255], [255, 208, 32], [255, 48, 224], [32, 240, 255]]
/** the frame area the works hang at, in cm², and the camera’s distance from them and vertical field of view in degrees */
const area = 3000
const distance = 3.2
const fov = 23
const view = {
  width: 640,
  height: 480,
}
const period = canvasMaterials.blinking.period
/** how bright a pixel is, the mean of its channels */
const level = ([red, green, blue]: [number, number, number]) => (red + green + blue) / 3
/** Paints the test picture and its light map in the page, as blob URLs: switched-off bulbs of pale glass outlined in black on a night sky, strung on a gray wire, and the bulbs in six colors on transparency. */
const paintTestImages = (page: Page) => page.evaluate(async ({chain, height, lights, size, width}) => {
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
      color: lights.map(([red, green, blue]) => `rgb(${red} ${green} ${blue})`).join(' | '),
      radius: size - 1,
    }]),
  }
}, {
  ...picture,
  chain: bulbs,
  lights: colors,
  size: radius,
})
test.skipIf(Bun.env.LIVE_TEST !== 'true')('a work on the blinking canvas material lights its bulbs in two strings taking turns, from the light map it came with, and leaves the rest of its image as the snow crust shows it', async () => {
  // Under ?frozen_time, every shader’s clock stands still: at a quarter of the period string A is lit and B out, at three quarters the other way round. The work hangs in the same spot at either moment, so the room lights its snow crust alike and only the lights tell the two apart.
  const moments: Array<Array<[number, number, number]>> = []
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
    const work = await callWebmcpTool(page, 'add_portrait', {
      image,
      light_map: lightMap,
      canvas_material: 'blinking',
      target: {
        wall_id: 'studio-north',
        position: {
          x: 0,
          y: 2,
        },
      },
      frame: 'marly',
      size: area,
    }) as PortraitAddition
    expect(work).toMatchObject({
      canvasMaterial: 'blinking',
      lightMap: true,
    })
    const dumped = await callWebmcpTool(page, 'dump_portraits') as Array<PortraitDump>
    expect(dumped.find(other => other.id === work.id)).toHaveProperty('lightMap', true)
    // Its light map is read by now, which wait_for_loading waits for along with the pipelines.
    await callWebmcpTool(page, 'wait_for_loading', {timeout: 60})
    const {height, position: [x, y, z], rotation, width} = work
    await page.evaluate(camera => globalThis.slopGallery!.fly!(camera), {
      position: [x + distance * Math.sin(rotation), y, z + distance * Math.cos(rotation)] as [number, number, number],
      rotation: [0, rotation, 0] as [number, number, number],
      fov,
    })
    await waitForFrames(page, 4)
    await callWebmcpTool(page, 'wait_for_loading', {timeout: 60})
    // As the camera sees the work head-on from 3.2 m: the middle of each bulb, of each gap between two a little above the wire, and of the night sky in the picture’s corner, far from every bulb.
    const halfHeight = distance * Math.tan(degreesToRadians(fov / 2))
    const halfWidth = halfHeight * view.width / view.height
    const spots = [...bulbs, ...bulbs.slice(1).map((bulb, index) => ({
      x: (bulb.x + bulbs[index].x) / 2,
      y: bulb.y - 15,
    })), {
      x: 8,
      y: 10,
    }].map(spot => ({
      x: Math.round(view.width / 2 * (1 + (spot.x / picture.width - 0.5) * width / halfWidth)),
      y: Math.round(view.height / 2 * (1 - (0.5 - spot.y / picture.height) * height / halfHeight)),
    }))
    // the mean of each channel of the 3 × 3 pixels round each spot
    moments.push(await page.evaluate(async points => {
      const {pixels, width: columns} = await globalThis.slopGallery!.capturePixels!()
      return points.map(point => {
        const sums: [number, number, number] = [0, 0, 0]
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const index = ((point.y + dy) * columns + point.x + dx) * 4
            for (const channel of [0, 1, 2]) {
              sums[channel] += pixels[index + channel] / 9
            }
          }
        }
        return sums
      })
    }, spots))
    expect(errors).toEqual([])
  }
  const [first, second] = moments
  for (const index of bulbs.keys()) {
    // The first bulb starts string A, and neighbors take turns.
    const [on, off] = index % 2 ? [second, first] : [first, second]
    expect(level(on[index]) - level(off[index]), `bulb ${index}`).toBeGreaterThan(60)
  }
  // Between two bulbs, the glow takes the color of whichever is lit.
  for (const gap of bulbs.keys().take(bulbs.length - 1)) {
    const [lit, out] = gap % 2 ? [gap + 1, gap] : [gap, gap + 1]
    const direction = vec3.sub(vec3.create(), colors[lit], colors[out])
    const change = vec3.sub(vec3.create(), first[bulbs.length + gap], second[bulbs.length + gap])
    const along = vec3.dot(change, direction) / vec3.length(direction)
    expect(along, `gap ${gap}`).toBeGreaterThan(5)
  }
  // Far from the bulbs, the snow crust shows alike at either moment.
  expect(Math.abs(level(first.at(-1)!) - level(second.at(-1)!))).toBeLessThan(4)
}, 240_000)
