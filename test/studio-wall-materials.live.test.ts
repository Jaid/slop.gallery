import type {Material, Mesh, Scene} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {callWebmcpTool} from 'capture-session/script'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'

const finishes = ['zellige', 'grasscloth', 'fluted-walnut', 'rammed-earth', 'patinated-copper'] as const
for (const graphics of ['fast', 'heavy']) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`Studio wall finishes load and replace all four walls and the ceiling in ${graphics} graphics`, async () => {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      room: 'studio',
      seed: '0',
      graphics,
      development: 'true',
      portraits: '0',
      width: '800',
      height: '600',
    })
    await using gallery = await openHeadlessGallery(setup, {
      cacheDir: 'node_modules/.vite-studio-walls',
      initScripts: [() => {
        const scenes: Array<Scene> = []
        const observer = new EventTarget
        observer.addEventListener('observe', event => {
          const object = (event as CustomEvent<Scene>).detail
          if (object.isScene) {
            scenes.push(object)
          }
        })
        Object.assign(globalThis, {
          __THREE_DEVTOOLS__: observer,
          studioWallTestScenes: scenes,
        })
      }],
    })
    const {page} = gallery
    const materialIds = () => page.evaluate(() => {
      const {studioWallTestScenes} = globalThis as typeof globalThis & {studioWallTestScenes?: Array<Scene>}
      const scene = studioWallTestScenes?.find(candidate => candidate.getObjectByName('studio-ceiling-slab'))
      return ['wall-studio-north', 'wall-studio-east', 'wall-studio-south', 'wall-studio-west', 'studio-ceiling-slab'].map(name => ((scene?.getObjectByName(name) as Mesh | undefined)?.material as Material | undefined)?.uuid ?? '')
    })
    await page.waitForFunction(() => {
      const {studioWallTestScenes} = globalThis as typeof globalThis & {studioWallTestScenes?: Array<Scene>}
      return studioWallTestScenes?.some(scene => scene.getObjectByName('wall-studio-north'))
    }, {timeout: 120_000})
    let [previous] = await materialIds()
    expect(previous).toBeTruthy()
    for (const id of finishes) {
      await callWebmcpTool(page, 'set_world_tuning', {values: {studio: {walls: id}}})
      await page.waitForFunction(old => {
        const {studioWallTestScenes} = globalThis as typeof globalThis & {studioWallTestScenes?: Array<Scene>}
        const scene = studioWallTestScenes?.find(candidate => candidate.getObjectByName('studio-ceiling-slab'))
        const wall = scene?.getObjectByName('wall-studio-north') as Mesh | undefined
        const ceiling = scene?.getObjectByName('studio-ceiling-slab') as Mesh | undefined
        const material = wall?.material as Material | undefined
        return material?.uuid && material.uuid !== old && ceiling?.material === material
      }, {timeout: 120_000}, previous)
      await waitForFrames(page, 3)
      const ids = await materialIds()
      expect(ids.every(value => value === ids[0] && value !== previous)).toBe(true)
      previous = ids[0]
    }
  }, 600_000)
}
