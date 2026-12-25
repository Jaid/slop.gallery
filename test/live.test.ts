import type {GalleryDiagnostics} from '../src/lib/diagnostics.ts'
import type {Vec3} from '../src/lib/gallery/types.ts'
import type {Page} from 'puppeteer-core'

import {expect, test} from 'bun:test'

import {defaultEgoOptions} from 'ego-player'
import fs from 'fs-extra'
import {vec3} from 'math'

import {openHeadlessGallery, resolveGallerySetup, waitForGallery} from '../scripts/lib/headlessGallery.ts'
import {maximumFrameReach} from '../src/frames/base/PortraitFrame.ts'
import {maximumSeed} from '../src/lib/environmentSeed.ts'
import {portraitLabelLayout} from '../src/lib/gallery/portraitLabel.ts'
import {wallCoordinates, wallPosition} from '../src/lib/placement/wallGeometry.ts'
import slopGallery from '../src/worlds/gallery/index.ts'

const viewport = {
  width: 1280,
  height: 720,
}
const snapshot = (page: Page) => page.evaluate(() => globalThis.slopGallery!.snapshot!())
/** one part of the page’s snapshot */
const snapshotOf = <Key extends keyof GalleryDiagnostics>(page: Page, key: Key) => page.evaluate(name => globalThis.slopGallery!.snapshot!()[name], key) as Promise<GalleryDiagnostics[Key]>
const portraitOf = (page: Page, match: {id: string}) => page.evaluate(({id}) => globalThis.slopGallery!.snapshot!().portraits.find(portrait => portrait.id === id)!, match)
/** Waits for a work that none of the works with the ids `known` is, which an import brought in, until its label is done, and resolves with it. */
const arrivalOf = async (page: Page, known: ReadonlyArray<string>) => {
  const arrived = (ids: ReadonlyArray<string>) => globalThis.slopGallery!.snapshot!().portraits.find(portrait => !ids.includes(portrait.id) && !portrait.pending)
  await page.waitForFunction(arrived, {}, known)
  return (await page.evaluate(arrived, known))!
}
const propOf = (page: Page, id: string) => page.evaluate(prop => globalThis.slopGallery!.snapshot!().props.find(candidate => candidate.id === prop)!, id)
/** the rotation of the player’s view, yaw before pitch, that looks from `from` at `to` */
const lookAt = (from: Vec3, to: Vec3) => {
  const [dx, dy, dz] = to.map((value, axis) => value - from[axis])
  const yaw = Math.atan2(-dx, -dz)
  const pitch = Math.atan2(dy, Math.hypot(dx, dz))
  return [Math.cos(yaw / 2) * Math.sin(pitch / 2), Math.sin(yaw / 2) * Math.cos(pitch / 2), -Math.sin(yaw / 2) * Math.sin(pitch / 2), Math.cos(yaw / 2) * Math.cos(pitch / 2)]
}
const teleport = (page: Page, eye: Vec3, target: Vec3) => page.evaluate((position, rotation) => globalThis.slopGallery!.teleport!(position, rotation), eye, lookAt(eye, target))
const eyeAt = (position: Vec3): Vec3 => [position[0], slopGallery.floorHeight(position) + defaultEgoOptions.eyeHeight, position[2]]
/** where to stand `distance` meters in front of a wall at its coordinate `u`, looking at height `y` on it */
const facingWall = (wallId: string, u: number, y: number, distance = 2.4) => {
  const wall = slopGallery.walls.find(candidate => candidate.id === wallId)!
  return {
    eye: eyeAt(wallPosition(wall, u, y, distance)),
    target: wallPosition(wall, u, y, 0),
  }
}
const enter = async (page: Page) => {
  await page.click('#enter-gallery')
  await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().locked && !globalThis.slopGallery!.snapshot!().frozen)
}
/** What the Escape key does, which headless Chrome doesn’t act on: the browser releases the pointer lock while the page keeps the focus, which brings up the pause menu and freezes the world. */
const pause = async (page: Page) => {
  await page.evaluate(() => document.exitPointerLock())
  await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().menuStage === 'pause' && !globalThis.slopGallery!.snapshot!().locked)
}
/** What the Windows key or switching the tab does: the window loses the focus, which releases the pointer lock and brings up the menu over the running world. */
const tabOut = async (page: Page) => {
  await page.evaluate(() => {
    dispatchEvent(new Event('blur'))
    document.exitPointerLock()
  })
  await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().menuStage === 'unfocus' && !globalThis.slopGallery!.snapshot!().locked)
}
const imageFixture = (page: Page) => page.evaluate(async () => {
  const canvas = new OffscreenCanvas(600, 300)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#dc472e'
  context.fillRect(0, 0, 600, 300)
  context.fillStyle = '#244746'
  context.fillRect(100, 50, 300, 200)
  const pngBlob = await canvas.convertToBlob({type: 'image/png'})
  const bytes = new Uint8Array(await pngBlob.arrayBuffer())
  return bytes.toBase64()
})
const paste = (page: Page, image: string, name: string) => page.evaluate((encoded, fileName) => {
  const clipboardData = new DataTransfer
  clipboardData.items.add(new File([Uint8Array.fromBase64(encoded)], `${fileName}.png`, {type: 'image/png'}))
  document.body.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }))
}, image, name)
const drag = (page: Page, type: string, image: string, name: string) => page.evaluate((eventType, encoded, fileName) => {
  const dataTransfer = new DataTransfer
  dataTransfer.items.add(new File([Uint8Array.fromBase64(encoded)], `${fileName}.png`, {type: 'image/png'}))
  document.querySelector('canvas')!.dispatchEvent(new DragEvent(eventType, {
    dataTransfer,
    bubbles: true,
    cancelable: true,
  }))
}, type, image, name)
/** Teleports round a prop until the view aims at it from about a meter and a half, and resolves with where it stood then. */
const approach = async (page: Page, id: string) => {
  const {position} = await propOf(page, id)
  const center: Vec3 = [position.x, position.y, position.z]
  for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 6) {
    const eye = eyeAt([center[0] + Math.sin(angle) * 1.3, center[1], center[2] + Math.cos(angle) * 1.3])
    await teleport(page, eye, center)
    if (await page.waitForFunction(prop => globalThis.slopGallery!.snapshot!().active === prop, {timeout: 2000}, id).then(() => true, () => false)) {
      return eye
    }
  }
  throw new Error(`Found no place to aim at ${id} from.`)
}
test.skipIf(Bun.env.LIVE_TEST !== 'true')('production gallery: visible WebGPU, walking, hanging, imports, fusion, carrying, freezing and new games', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    seed: '1',
    graphics: 'heavy',
    width: String(viewport.width),
    height: String(viewport.height),
    warmup_scale: 'false',
  })
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-live'})
  const {page} = gallery
  const errors: Array<string> = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  await fs.ensureDir('out/live-test')
  try {
    await page.evaluate(() => document.fonts.ready)
    // The loading screen fades out to the menu once the scene is ready.
    await page.waitForFunction(() => !document.querySelector('#loading-screen'))
    const welcome = await snapshot(page)
    expect(welcome.locked).toBe(false)
    expect(await page.$('[data-testid="menu-overlay"]')).not.toBeNull()
    // `?ai=false` hides every AI option, the AI service’s section included.
    expect(await page.$('[data-testid="connection"]')).toBeNull()
    await page.screenshot({path: 'out/live-test/production-welcome.png'})
    await page.click('[aria-label="Mute audio"]')
    await enter(page)
    expect(await page.$('[data-testid="menu-overlay"]')).toBeNull()
    // Test the composited browser screenshot, not just a nonblack GPU readback.
    const screenshot = await page.screenshot({path: 'out/live-test/production-gallery.png'})
    const variance = await page.evaluate(async encoded => {
      const screenshotResponse = await fetch(`data:image/png;base64,${encoded}`)
      const bitmap = await createImageBitmap(await screenshotResponse.blob())
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      const pixels = context.getImageData(bitmap.width / 4, bitmap.height / 4, bitmap.width / 2, bitmap.height / 2).data
      bitmap.close()
      const values = Array.from({length: pixels.length / 4}, (_, i) => pixels[i * 4])
      const mean = values.reduce((a, b) => a + b) / values.length
      return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
    }, screenshot.toBase64())
    expect(variance).toBeGreaterThan(100)
    await page.waitForFunction(() => globalThis.slopGallery!.player?.grounded === true, {timeout: 120_000})
    const rendered = await snapshot(page)
    expect(rendered.webGPU).toBe(true)
    expect(rendered.room).toBe(slopGallery.defaultRoom)
    const baseline = rendered.portraits.length
    expect(baseline).toBeGreaterThan(0)
    // W walks the way the view looks.
    await page.keyboard.down('w')
    try {
      await page.waitForFunction(([x, , z]) => {
        const {camera} = globalThis.slopGallery!.snapshot!()
        return Math.hypot(camera[0] - x, camera[2] - z) > 0.3
      }, {}, rendered.camera)
    } finally {
      await page.keyboard.up('w')
    }
    // The mouse buttons only act on the canvas under the pointer.
    await page.mouse.move(viewport.width / 2, viewport.height / 2)
    // The wall of this room that leaves its works the most space, wherever the seed hangs them, so another work also fits on it.
    const worksOn = ({id}: {id: string}) => rendered.portraits.filter(portrait => portrait.hung && portrait.wallId === id)
    const wall = slopGallery.walls.filter(candidate => candidate.room === rendered.room && worksOn(candidate).length > 0).toSorted((a, b) => b.width / worksOn(b).length - a.width / worksOn(a).length)[0]
    // A work without a caption: aiming at its placard shows the interaction hint but no second copy of the title.
    const uncaptioned = new Set(slopGallery.artworks.filter(artwork => !artwork.description).map(artwork => artwork.id))
    const work = worksOn(wall).find(({id}) => uncaptioned.has(id))!
    expect(work).toBeDefined()
    const u = wallCoordinates(wall, work.position)
    const placard = facingWall(wall.id, u, work.position[1] + portraitLabelLayout(work.height, maximumFrameReach).y)
    await teleport(page, placard.eye, placard.target)
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().activeLabel === id, {}, work.id)
    await page.waitForFunction(title => document.querySelector('[data-testid="interaction-hint"][data-visible="true"]')?.textContent.includes(title), {}, work.title!)
    expect(await page.$('[data-testid="artwork-overlay"]')).toBeNull()
    const front = facingWall(wall.id, u, work.position[1])
    await teleport(page, front.eye, front.target)
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().active === id && globalThis.slopGallery!.snapshot!().activeLabel === null, {}, work.id)
    expect(await page.$('[data-testid="artwork-overlay"]')).toBeNull()
    await page.mouse.down({button: 'left'})
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().held === id, {}, work.id)
    // Find another free spot along the same wall.
    let shift = 0
    let elsewhere = front
    for (const candidate of [0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
      elsewhere = facingWall(wall.id, u + candidate, work.position[1])
      await teleport(page, elsewhere.eye, elsewhere.target)
      if (await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().placement?.valid, {timeout: 1500}).then(() => true, () => false)) {
        shift = candidate
        break
      }
    }
    expect(shift).not.toBe(0)
    await page.mouse.up({button: 'left'})
    const moved = await portraitOf(page, {id: work.id})
    expect(moved.hung).toBe(true)
    expect(Math.abs(wallCoordinates(wall, moved.position) - u)).toBeGreaterThan(0.3)
    // A spot just above the floor is no place for it; letting go there leaves it where it hangs.
    await teleport(page, elsewhere.eye, wallPosition(wall, u + shift, moved.position[1], 0))
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().active === id, {}, work.id)
    await page.mouse.down({button: 'left'})
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().held === id, {}, work.id)
    await teleport(page, elsewhere.eye, wallPosition(wall, u + shift, slopGallery.floorHeight(elsewhere.eye) + 0.2, 0))
    await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().placement?.valid === false)
    await page.mouse.up({button: 'left'})
    const {position: kept} = await portraitOf(page, {id: work.id})
    expect(kept).toEqual(moved.position)
    // The right button throws what is held, which takes it off the wall.
    await teleport(page, elsewhere.eye, wallPosition(wall, u + shift, moved.position[1], 0))
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().active === id, {}, work.id)
    await page.mouse.down({button: 'left'})
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().held === id, {}, work.id)
    // Down onto the floor behind the player, where it hits no other work, which would fuse with it.
    await teleport(page, elsewhere.eye, wallPosition(wall, u + shift, slopGallery.floorHeight(elsewhere.eye), 4.5))
    await page.mouse.down({button: 'right'})
    await page.mouse.up({button: 'right'})
    await page.mouse.up({button: 'left'})
    await page.waitForFunction(id => !globalThis.slopGallery!.snapshot!().portraits.find(portrait => portrait.id === id)!.hung, {}, work.id)
    // A file dropped while facing the spot the work left stands at the player’s feet rather than hanging there.
    const image = await imageFixture(page)
    await teleport(page, front.eye, front.target)
    await drag(page, 'dragenter', image, 'dropped fixture')
    await page.waitForSelector('[data-testid="drop-overlay"]')
    await drag(page, 'drop', image, 'dropped fixture')
    const arrived = await arrivalOf(page, rendered.portraits.map(portrait => portrait.id))
    // Its file name names nothing: an import has no title until its flavor text is written, which nobody writes without AI.
    expect(arrived.title).toBeUndefined()
    expect(arrived.hung).toBe(false)
    // Picked up from there, it hangs on the spot like any other work.
    await teleport(page, front.eye, arrived.position)
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().active === id, {}, arrived.id)
    await page.mouse.down({button: 'left'})
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().held === id, {}, arrived.id)
    await teleport(page, front.eye, front.target)
    await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().placement?.valid)
    await page.mouse.up({button: 'left'})
    const dropped = await portraitOf(page, arrived)
    expect(dropped.hung).toBe(true)
    expect(dropped.wallId).toBe(wall.id)
    // The menu of a lost focus leaves the world running, so the fusion below plays out behind it.
    await tabOut(page)
    expect(await snapshotOf(page, 'frozen')).toBe(false)
    await paste(page, image, 'pasted fixture')
    await page.waitForFunction(count => globalThis.slopGallery!.snapshot!().portraits.length === count + 2, {}, baseline)
    const pasted = await arrivalOf(page, [...rendered.portraits.map(portrait => portrait.id), dropped.id])
    expect(pasted.width / pasted.height).toBeCloseTo(2, 2)
    expect(pasted.hung).toBe(false)
    const fusing = await page.evaluate((first, second) => {
      globalThis.slopGallery!.fuse!(first, second)
      return globalThis.slopGallery!.snapshot!()
    }, dropped.id, pasted.id)
    expect(fusing.portraits.find(portrait => portrait.id === dropped.id)?.fusing).toBe(true)
    // Without AI, the fusion lays out a collage of its own, which flips out of the portal as the hung work, using up the other one, and has no title either.
    await page.waitForFunction((first, second) => {
      const {portraits} = globalThis.slopGallery!.snapshot!()
      return !portraits.some(portrait => portrait.id === second) && portraits.some(portrait => portrait.id === first && portrait.title === undefined && !portrait.fusing && !portrait.hung)
    }, {timeout: 60_000}, dropped.id, pasted.id)
    expect(await snapshotOf(page, 'portraits')).toHaveLength(baseline + 1)
    // Only the seed survives a reload, so the imports are gone and every work is back where it began, while the visit continues the same game.
    await page.reload({waitUntil: 'domcontentloaded'})
    await waitForGallery(page)
    const reloaded = await snapshot(page)
    expect(reloaded.menuStage).toBe('return')
    expect(reloaded.portraits.map(portrait => [portrait.id, portrait.position])).toEqual(rendered.portraits.map(portrait => [portrait.id, portrait.position]))
    // A reloaded page waits for its rooms again before the physics runs.
    await page.waitForFunction(() => globalThis.slopGallery!.player?.grounded === true, {timeout: 120_000})
    // Carried props leave the physics: neither the player nor anything else moves them, until they are let go of, thrown or not.
    await page.waitForFunction(() => globalThis.slopGallery!.snapshot!().props.some(candidate => candidate.id.startsWith('prop-orb-')), {timeout: 120_000})
    const props = await snapshotOf(page, 'props')
    const prop = props.find(candidate => candidate.id.startsWith('prop-orb-'))!
    await enter(page)
    await approach(page, prop.id)
    const propState = () => propOf(page, prop.id)
    await page.mouse.down({button: 'left'})
    await page.waitForFunction(id => {
      const state = globalThis.slopGallery!.snapshot!()
      const colliders = state.props.find(candidate => candidate.id === id)?.collidersEnabled
      return state.held === id && colliders?.length && colliders.every(enabled => !enabled)
    }, {}, prop.id)
    // Drop on the clear floor in front of the painting. An orb dropped where it was picked up can keep rolling off furniture.
    await teleport(page, front.eye, front.target)
    await page.waitForFunction((id, eye) => {
      const position = globalThis.slopGallery!.snapshot!().props.find(candidate => candidate.id === id)!.visualPosition
      return Math.hypot(...position.map((value, axis) => value - eye[axis])) < 2
    }, {}, prop.id, front.eye)
    await page.mouse.up({button: 'left'})
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().held === null && globalThis.slopGallery!.snapshot!().props.find(candidate => candidate.id === id)!.collidersEnabled.every(Boolean), {}, prop.id)
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().props.find(candidate => candidate.id === id)!.sleeping, {timeout: 30_000}, prop.id)
    const thrower = await approach(page, prop.id)
    await page.mouse.down({button: 'left'})
    await page.waitForFunction(id => globalThis.slopGallery!.snapshot!().held === id, {}, prop.id)
    // Level across the room, so it is still flying when the world freezes.
    const {room: roomId} = await snapshot(page)
    const room = slopGallery.rooms.find(candidate => candidate.id === roomId)!
    await teleport(page, thrower, [room.center[0], thrower[1], room.center[1]])
    await Bun.sleep(200)
    const {visualPosition: beforeThrow} = await propState()
    await page.keyboard.press('q')
    await page.mouse.up({button: 'left'})
    // The pause menu of the Escape key freezes the world: the thrown prop hangs in the air until the player resumes.
    await Bun.sleep(120)
    await pause(page)
    const hanging = await propState()
    expect(await snapshotOf(page, 'frozen')).toBe(true)
    expect(hanging.sleeping).toBe(false)
    await Bun.sleep(700)
    const stillHanging = await propState()
    expect(stillHanging.position).toEqual(hanging.position)
    expect(stillHanging.visualPosition).toEqual(hanging.visualPosition)
    await enter(page)
    expect(await snapshotOf(page, 'frozen')).toBe(false)
    await Bun.sleep(400)
    const thrown = await propState()
    expect(thrown.collidersEnabled.every(Boolean)).toBe(true)
    expect(vec3.distance(thrown.visualPosition, beforeThrow)).toBeGreaterThan(0.2)
    expect(Math.hypot(thrown.position.x - hanging.position.x, thrown.position.y - hanging.position.y, thrown.position.z - hanging.position.z)).toBeGreaterThan(0.1)
    await pause(page)
    // Both captures of the frozen scene keep its size.
    const captures = await page.evaluate(async () => {
      const [a, b] = await Promise.all([globalThis.slopGallery!.captureFrame!(), globalThis.slopGallery!.captureFrame!()])
      return [a.width, b.width, a.nonBlackFraction]
    })
    expect(captures[0]).toBe(viewport.width)
    expect(captures[1]).toBe(viewport.width)
    expect(captures[2]).toBeGreaterThan(0.9)
    // The pause menu fits a narrow window without scrolling sideways.
    await page.setViewport({
      width: 760,
      height: 900,
    })
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth)
    await page.screenshot({path: 'out/live-test/production-narrow.png'})
    // With ?graphics, changing the preset opens another page rather than rebuilding the frozen scene in place.
    await Promise.all([page.waitForNavigation({waitUntil: 'domcontentloaded'}), page.click('[aria-label="Heavy graphics"]')])
    await waitForGallery(page)
    const fastUrl = new URL(page.url())
    expect(fastUrl.searchParams.get('graphics')).toBe('fast')
    expect(await page.evaluate(() => localStorage.getItem('slop-gallery-graphics'))).toBeNull()
    await page.waitForSelector('[aria-label="Heavy graphics"]')
    expect(await page.$eval('[aria-label="Heavy graphics"] small', element => element.textContent)).toBe('Fast')
    await page.screenshot({path: 'out/live-test/production-fast.png'})
    // With ?seed, Reroll seed rolls a new one into the URL and leaves the stored game alone, so the menu still offers to continue it.
    await page.waitForSelector('xpath/.//button[normalize-space(.)="Reroll seed"]')
    const urlBeforeReroll = URL.parse(page.url())!
    await Promise.all([page.waitForNavigation({waitUntil: 'domcontentloaded'}), page.click('xpath/.//button[normalize-space(.)="Reroll seed"]')])
    await waitForGallery(page)
    const urlAfterReroll = URL.parse(page.url())!
    const rerolled = await snapshotOf(page, 'seed')
    expect(rerolled).toBeWithin(1, maximumSeed + 1)
    expect(urlAfterReroll.searchParams.get('seed')).toBe(String(rerolled))
    for (const url of [urlBeforeReroll, urlAfterReroll]) {
      url.searchParams.set('seed', '')
    }
    expect(urlAfterReroll.href).toBe(urlBeforeReroll.href)
    expect(await snapshotOf(page, 'menuStage')).toBe('return')
    // Every file the page loaded came from its own server.
    const origins = await page.evaluate(() => [...new Set(performance.getEntriesByType('resource').map(entry => URL.parse(entry.name)!.origin))])
    expect(origins.filter(origin => origin !== URL.parse(page.url())!.origin && origin !== 'null')).toEqual([])
    // Without WebGPU, the page says so instead of rendering anything.
    const fallback = await page.browser().newPage()
    await fallback.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'gpu', {value: undefined}))
    await fallback.goto(page.url(), {waitUntil: 'domcontentloaded'})
    await fallback.waitForSelector('[data-testid="render-error"]')
    expect(await fallback.$eval('[data-testid="render-error"]', element => element.textContent)).toContain('WebGPU is unavailable')
    expect(await fallback.$$eval('canvas', elements => elements.length)).toBe(0)
    await fallback.close()
    expect(errors).toEqual([])
  } catch (error) {
    await page.screenshot({path: 'out/live-test/live-failure.png'})
    console.log('Browser errors:', errors)
    const {portraits, props, ...state} = await snapshot(page)
    console.log(JSON.stringify(state), JSON.stringify(portraits.filter(portrait => !portrait.hung || portrait.title === undefined)))
    throw error
  }
}, 600_000)
