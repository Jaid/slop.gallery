import type {Mesh, Scene} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {openHeadlessGallery, resolveGallerySetup, waitForFrames} from '../scripts/lib/headlessGallery.ts'
import {createStone} from '../src/stones/index.ts'
import {stoneIds} from '../src/stones/lib/stoneIds.ts'

// All stone shaders compile on the same Antiphon geometry. Keep Block in the matrix to cover both model components.
const variants = [
  {
    sculpture: 'block' as const,
    stone: 'sawn' as const,
  },
  ...stoneIds.map(stone => ({
    sculpture: 'antiphon' as const,
    stone,
  })),
]
for (const {sculpture, stone} of variants) {
  test.skipIf(Bun.env.LIVE_TEST !== 'true')(`the mounted ${sculpture} sculpture renders with its socket’s ${stone} material`, async () => {
    const setup = await resolveGallerySetup({
      target: Bun.env.LIVE_TARGET ?? 'dist',
      room: 'salon',
      world_reach: 'room',
      sculpture,
      stone: sculpture === 'block' ? undefined : stone,
      seed: '0',
      graphics: 'fast',
      width: '800',
      height: '450',
      warmup_scale: 'false',
    })
    // Three’s devtools hook gives the test the actual mounted meshes, without exposing the scene in the game’s API.
    await using gallery = await openHeadlessGallery(setup, {
      cacheDir: 'node_modules/.vite-sculptures',
      initScripts: [() => {
        const errors: Array<string> = []
        const reportError = console.error.bind(console)
        console.error = (...values: Array<unknown>) => {
          errors.push(values.map(String).join(' '))
          reportError(...values)
        }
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
          sculptureTestScenes: scenes,
          sculptureTestErrors: errors,
        })
      }],
    })
    const {page} = gallery
    await page.evaluate(() => globalThis.slopGallery!.fly!({
      position: [15.36, 2.1, -21.45],
      rotation: [-0.03, 0.268, 0],
      fov: 48,
    }))
    await waitForFrames(page, 4)
    const rendered = await page.evaluate(async () => {
      const {sculptureTestErrors, sculptureTestScenes} = globalThis as typeof globalThis & {
        sculptureTestErrors: Array<string>
        sculptureTestScenes: Array<Scene>
      }
      const scene = sculptureTestScenes.find(candidate => candidate.getObjectByName('salon-sculpture'))
      const socket = scene?.getObjectByName('sculpture socket') as Mesh | undefined
      const matches: Array<boolean> = []
      scene?.getObjectByName('salon-sculpture')?.traverseVisible(object => {
        if ('isMesh' in object) {
          matches.push(!!socket?.material && (object as Mesh).material === socket.material)
        }
      })
      const {nonBlackFraction} = await globalThis.slopGallery!.captureFrame!()
      return {
        matches,
        materialName: socket && !Array.isArray(socket.material) ? socket.material.name : undefined,
        nonBlackFraction,
        shaderErrors: sculptureTestErrors.filter(message => /WGSL|WebGPURenderer/u.test(message)),
      }
    })
    const expected = createStone(stone)
    const expectedName = expected.name
    expected.dispose()
    expect(rendered.materialName).toBe(expectedName)
    expect(rendered.matches.length).toBeGreaterThan(0)
    expect(rendered.matches.every(Boolean)).toBe(true)
    expect(rendered.nonBlackFraction).toBeGreaterThan(0.5)
    expect(rendered.shaderErrors).toEqual([])
  }, 120_000)
}
