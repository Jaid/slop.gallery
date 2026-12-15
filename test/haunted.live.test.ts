import type {CanvasMaterialId} from '../src/canvas_materials/index.ts'
import type {PortraitAddition} from '../src/lib/webmcp/addPortrait.ts'
import type {PortraitDump} from '../src/lib/webmcp/dumpPortraits.ts'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {callWebmcpTool} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import HauntedCanvasMaterial from '../src/canvas_materials/haunted/HauntedCanvasMaterial.ts'

type Rgb = [number, number, number]
type Vec3 = [number, number, number]

/** the picture’s size in pixels, 4:3 */
const picture = {
  width: 400,
  height: 300,
}
/** the frame area the work hangs at, in cm², and the camera’s distance from its middle and vertical field of view in degrees */
const area = 3000
const distance = 2.5
const fov = 30
/** how far round the work the camera looks at it from, in degrees off head-on: far enough for the haunted material to reveal its ghosts fully */
const slant = 55
const view = {
  width: 640,
  height: 480,
}
/** the haunted material as it ships, whose fields the expected colors follow */
const shipping = new HauntedCanvasMaterial
/** the test picture’s colors: a slate night, and the lighter band across its middle, where the camera looks */
const night: Rgb = [40, 45, 60]
const band: Rgb = [80, 85, 100]
/** how bright a pixel is, the mean of its channels */
const level = ([red, green, blue]: Rgb) => (red + green + blue) / 3
/** What the haunted material’s color correction turns a color of the picture into where it applies as far as `amount` (0–1), as `correct` in `paintApparitions.ts` makes it in display space: its levels from the black point up, brighter, its midtones bent by the gamma, more contrasty along an S-curve round the middle gray and more saturated. */
const correctionOf = (rgb: Rgb, amount: number): Rgb => {
  const {blackPoint, brightness, contrast, gamma, saturation} = shipping.correction
  const curved = rgb.map(channel => {
    const bent = (Math.max(0, (channel / 255 - blackPoint) / Math.max(0.01, 1 - blackPoint)) * brightness) ** (1 / Math.max(0.01, gamma))
    const within = Math.min(0.9999, Math.max(0.0001, bent))
    return within ** contrast / (within ** contrast + (1 - within) ** contrast) + Math.max(0, bent - 1)
  })
  const luma = 0.2126 * curved[0] + 0.7152 * curved[1] + 0.0722 * curved[2]
  return rgb.map((channel, index) => channel + (Math.max(0, luma + (curved[index] - luma) * saturation) * 255 - channel) * amount) as Rgb
}
/** What the haunted material turns a color of the picture far from its ghosts into where they show as far as `revealed` (0–1): the share of the color correction that doesn’t keep to the area round them. */
const lookOf = (rgb: Rgb, revealed: number): Rgb => correctionOf(rgb, revealed * (1 - shipping.correction.focus))
/** how far the haunted material reveals its ghosts at the angle of `degrees` off head-on, 0–1 */
const revealedAt = (degrees: number) => {
  const {revealFrom, revealTo} = shipping
  const share = Math.min(1, Math.max(0, (Math.sin(degrees * Math.PI / 180) - revealFrom) / (revealTo - revealFrom)))
  return share * share * (3 - 2 * share)
}
/** Paints the test picture and its ghost map in the page, as blob URLs: a slate night with a lighter band across its middle, and a ghost filling the left half of the picture, white on black. */
const paintTestImages = (page: Page) => page.evaluate(async ({width, height, colors}) => {
  const paint = async (draw: (context: OffscreenCanvasRenderingContext2D) => void) => {
    const canvas = new OffscreenCanvas(width, height)
    draw(canvas.getContext('2d')!)
    return URL.createObjectURL(await canvas.convertToBlob({type: 'image/png'}))
  }
  return {
    image: await paint(context => {
      context.fillStyle = `rgb(${colors.night.join(' ')})`
      context.fillRect(0, 0, width, height)
      context.fillStyle = `rgb(${colors.band.join(' ')})`
      context.fillRect(0, height * 0.4, width, height * 0.2)
    }),
    ghostMap: await paint(context => {
      context.fillStyle = 'rgb(0 0 0)'
      context.fillRect(0, 0, width, height)
      context.fillStyle = 'rgb(255 255 255)'
      context.fillRect(0, 0, width / 2, height)
    }),
  }
}, {
  ...picture,
  colors: {
    night,
    band,
  },
})
/** Where on the screen the world position lies, seen from the camera at `eye` turned by `yaw` round the up axis, level. */
const project = ([x, y, z]: Vec3, eye: Vec3, yaw: number) => {
  const [dx, dy, dz] = [x - eye[0], y - eye[1], z - eye[2]]
  const depth = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw)
  const tangent = Math.tan(fov / 2 * Math.PI / 180)
  return {
    x: Math.round(view.width / 2 * (1 + across / (depth * tangent * view.width / view.height))),
    y: Math.round(view.height / 2 * (1 - dy / (depth * tangent))),
  }
}
/** What the camera sees of the work in the middle of its left half, where the ghost map draws a ghost, and of its right half, where it draws none, both on the band, head-on and at {@link slant}, each the mean of the 5 × 5 pixels round the spot, on `material` or flat without one, with the ghost map or without. */
const look = async (material: CanvasMaterialId | undefined, haunted: boolean) => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    seed: '0',
    room: 'studio',
    graphics: 'fast',
    width: String(view.width),
    height: String(view.height),
    warmup_scale: 'false',
    frozen_time: '0',
  })
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-haunted'})
  const {page} = gallery
  const errors: Array<string> = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  const {ghostMap, image} = await paintTestImages(page)
  const work = await callWebmcpTool(page, 'add_portrait', {
    image,
    ...haunted ? {ghost_map: ghostMap} : {},
    ...material ? {canvas_material: material} : {},
    target: {
      wall_id: 'studio-north',
      position: {
        x: 0,
        y: 2,
      },
    },
    frame: 'whistler',
    size: area,
  }) as PortraitAddition
  expect(work.canvasMaterial).toBe(material)
  expect(work.ghostMap).toBe(haunted || undefined)
  const dumped = await callWebmcpTool(page, 'dump_portraits') as Array<PortraitDump>
  expect(dumped.find(other => other.id === work.id)?.ghostMap).toBe(haunted || undefined)
  // Its ghost map is read by now, which wait_for_loading waits for along with the pipelines.
  await callWebmcpTool(page, 'wait_for_loading', {timeout: 60})
  const {position: [x, y, z], width} = work
  const spots: Array<Vec3> = [[x - width / 4, y, z], [x + width / 4, y, z]]
  const seen: Record<string, Array<Rgb>> = {}
  for (const angle of [0, slant]) {
    const yaw = angle * Math.PI / 180
    const eye: Vec3 = [x - distance * Math.sin(yaw), y, z + distance * Math.cos(yaw)]
    await page.evaluate(camera => globalThis.slopGallery!.fly!(camera), {
      position: eye,
      rotation: [0, -yaw, 0] as Vec3,
      fov,
    })
    await waitForFrames(page, 4)
    await callWebmcpTool(page, 'wait_for_loading', {timeout: 60})
    seen[angle] = await page.evaluate(async points => {
      const {pixels, width: columns} = await globalThis.slopGallery!.capturePixels!()
      return points.map(point => {
        const sums: [number, number, number] = [0, 0, 0]
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const index = ((point.y + dy) * columns + point.x + dx) * 4
            for (const channel of [0, 1, 2]) {
              sums[channel] += pixels[index + channel] / 25
            }
          }
        }
        return sums
      })
    }, spots.map(spot => project(spot, eye, -yaw)))
  }
  expect(errors).toEqual([])
  return seen
}
test.skipIf(Bun.env.LIVE_TEST !== 'true')('a work on the haunted canvas material shows its image as a flat work does, hides the ghosts of its ghost map head-on and reveals them seen at a slant, where the map draws them alone, and elsewhere changes the picture only as far as their color correction reaches', async () => {
  // The spot on the right half lies 16 cm from the ghost, out of the area round it the color correction may keep to.
  expect(shipping.correction.spread).toBeLessThan(0.08)
  const flat = await look(undefined, false)
  const plain = await look('haunted', false)
  const haunted = await look('haunted', true)
  const [ghost, clear] = [0, 1]
  for (const angle of [0, slant]) {
    for (const spot of [ghost, clear]) {
      // Without a ghost map, it shows the image as a flat work does from either side.
      expect(Math.abs(level(plain[angle][spot]) - level(flat[angle][spot])), `${angle}°, spot ${spot}`).toBeLessThan(3)
    }
  }
  // Head-on, the ghost map changes nothing.
  for (const spot of [ghost, clear]) {
    expect(Math.abs(level(haunted[0][spot]) - level(plain[0][spot])), `head-on, spot ${spot}`).toBeLessThan(3)
  }
  // At a slant, the ghost glows where the map draws it, and nowhere else.
  expect(level(haunted[slant][ghost]) - level(plain[slant][ghost])).toBeGreaterThan(40)
  expect(level(haunted[slant][clear]) - level(plain[slant][clear])).toBeLessThan(Math.max(0, level(lookOf(band, 1)) - level(band)) + 3)
  // There, the picture only takes on as much of the color correction as reaches there: its channel that shifts the most shifts that way, if it shifts at all.
  const shifts = lookOf(band, revealedAt(slant)).map((channel, index) => channel - band[index])
  const most = shifts.reduce((best, shift, index) => (Math.abs(shift) > Math.abs(shifts[best]) ? index : best), 0)
  if (Math.abs(shifts[most]) >= 6) {
    expect(Math.sign(haunted[slant][clear][most] - plain[slant][clear][most]) * Math.sign(shifts[most]), `channel ${most}`).toBe(1)
    expect(Math.abs(haunted[slant][clear][most] - plain[slant][clear][most])).toBeGreaterThan(Math.abs(shifts[most]) / 3)
  }
}, 300_000)
