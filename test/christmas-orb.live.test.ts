import type {Vec3} from '../src/lib/gallery/types.ts'
import type {PortraitDump} from '../src/lib/webmcp/dumpPortraits.ts'

import {expect, test} from 'bun:test'

import {callWebmcpTool, waitForLoadingItems} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup} from '../scripts/lib/headlessGallery.ts'

test.skipIf(Bun.env.LIVE_TEST !== 'true')('the Vesper’s Christmas Orb fuses with a portrait offline', async () => {
  const setup = await resolveGallerySetup({
    target: Bun.env.LIVE_TARGET ?? 'dist',
    room: 'vesper',
    world_reach: 'room',
    seed: '0',
    graphics: 'fast',
    width: '800',
    height: '450',
  })
  await using gallery = await openHeadlessGallery(setup, {cacheDir: 'node_modules/.vite-christmas-orb'})
  const {page} = gallery
  const errors: Array<string> = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  const prop = 'prop-orb-christmas'
  expect(await page.evaluate(id => globalThis.slopGallery!.snapshot!().props.filter(item => item.id === id).length, prop)).toBe(1)
  expect(await callWebmcpTool(page, 'load_orb', {id: 'christmas'})).toMatchObject({
    mood: 'christmas',
    effect: 'star-tree',
    photo: true,
    remains: 'transparent',
  })
  const portraits = async () => await callWebmcpTool(page, 'dump_portraits') as Array<PortraitDump>
  const before = await portraits()
  const work = before.find(candidate => candidate.hung && candidate.wallId?.startsWith('vesper-'))!
  const yaw = 2 * Math.atan2(work.quaternion[1], work.quaternion[3])
  const inFront = (distance: number): Vec3 => [work.position[0] + distance * Math.sin(yaw), work.position[1], work.position[2] + distance * Math.cos(yaw)]
  await page.evaluate(view => globalThis.slopGallery!.fly!(view), {
    position: inFront(4.5),
    rotation: [0, yaw, 0] as Vec3,
  })
  await waitForLoadingItems(page)
  await callWebmcpTool(page, 'throw_prop', {
    prop,
    portrait: work.id,
    from: inFront(2),
  })
  // Remains are staged while the portal opens; after a success the original disappears and the clear glass is solid again.
  await page.waitForFunction(id => {
    const {props} = globalThis.slopGallery!.snapshot!()
    return !props.some(item => item.id === id) && props.some(item => item.id.startsWith(`${id}-remains-`) && item.collidersEnabled.some(Boolean))
  }, {timeout: 60_000}, prop)
  const after = await portraits()
  expect(after.find(candidate => candidate.id === work.id)).toMatchObject({
    frame: 'ravenna',
    canvasMaterial: 'isogilt',
    hung: false,
  })
  expect(errors).toEqual([])
}, 180_000)
