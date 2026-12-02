import type {Mesh, Scene} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {salonSculptureSocket} from '../src/lib/gallery/salon.ts'
import {sculptures} from '../src/sculptures/index.ts'
import {createStone} from '../src/stones/index.ts'
import {stoneIds} from '../src/stones/lib/stoneIds.ts'

type SculptureProbe = {
  errors: Array<string>
  scenes: Array<Scene>
}

const variants = [
  ...Object.keys(sculptures).map(sculpture => ({
    sculpture,
    stone: 'sawn' as const,
  })),
  ...stoneIds.slice(1).map(stone => ({
    sculpture: 'antiphon',
    stone,
  })),
]
for (const {sculpture, stone} of variants) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`the ${sculpture} sculpture and socket render together in ${stone}`, async () => {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      room: 'salon',
      world_reach: 'room',
      sculpture,
      stone,
      seed: '0',
      graphics: 'fast',
      warmup_scale: 'false',
      width: '800',
      height: '450',
    })
    await using gallery = await openHeadlessGallery(setup, {
      cacheDir: 'node_modules/.vite-sculptures',
      initScripts: [() => {
        const probe: SculptureProbe = {
          errors: [],
          scenes: [],
        }
        // Observe the actual meshes and catch GPU errors starting with the first shader compilation.
        const observer = new EventTarget
        observer.addEventListener('observe', event => {
          const object = (event as CustomEvent<Scene>).detail
          if (object.isScene) {
            probe.scenes.push(object)
          }
        })
        // eslint-disable-next-line typescript/unbound-method -- Called below with the original receiver.
        const requestDevice = GPUAdapter.prototype.requestDevice
        GPUAdapter.prototype.requestDevice = async function (descriptor) {
          const device = await requestDevice.call(this, descriptor)
          device.addEventListener('uncapturederror', event => probe.errors.push(event.error.message))
          return device
        }
        Object.assign(globalThis, {
          __THREE_DEVTOOLS__: observer,
          sculptureProbe: probe,
        })
      }],
    })
    const {page} = gallery
    await page.evaluate(([x, y, z]) => globalThis.slopGallery!.fly!({
      position: [x, y + 2.2, z + 6.4],
      rotation: [0, 0, 0],
      fov: 47,
    }), salonSculptureSocket.position)
    await waitForFrames(page, 2)
    const result = await page.evaluate(async () => {
      await globalThis.slopGallery!.captureFrame!()
      const {sculptureProbe: {errors, scenes}} = globalThis as typeof globalThis & {sculptureProbe: SculptureProbe}
      const scene = scenes.find(candidate => candidate.getObjectByName('salon-sculpture'))
      const socket = scene?.getObjectByName('sculpture socket') as Mesh | undefined
      if (!socket) {
        throw new Error('Missing sculpture socket.')
      }
      const matches: Array<boolean> = []
      scene?.getObjectByName('salon-sculpture')?.traverseVisible(object => {
        if ('isMesh' in object) {
          matches.push((object as Mesh).material === socket.material)
        }
      })
      return {
        errors,
        matches,
        names: [socket.material].flat().map(material => material.name),
      }
    })
    const expected = createStone(stone)
    const name = expected.name
    expected.dispose()
    expect(result.names).toEqual([name])
    expect(result.matches.length).toBeGreaterThan(0)
    expect(result.matches.every(Boolean)).toBe(true)
    expect(result.errors).toEqual([])
  }, 120_000)
}
