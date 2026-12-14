import type {Vec3} from '../../src/lib/gallery/types.ts'

import {afterEach, beforeEach, expect, spyOn, test} from 'bun:test'

import {bodyPose, cameraPose, flyPlayer, galleryEvents, isTextInput, viewPortrait} from '../../src/lib/gallery/actions.ts'
import {forgetArrivals, useCollectionArrivals} from '../../src/lib/gallery/collectionArrivals.ts'
import {flyMode} from '../../src/lib/gallery/flyMode.ts'
import ImageImporter from '../../src/lib/gallery/ImageImporter.ts'
import {useGallery} from '../../src/lib/gallery/store.ts'
import worldClock from '../../src/lib/worldClock.ts'
import inlineEncoder from './fixtures/inlineEncoder.ts'

inlineEncoder()
const original = useGallery.getState()
const previous = {
  HTMLElement: globalThis.HTMLElement,
  createImageBitmap: globalThis.createImageBitmap,
  OffscreenCanvas: globalThis.OffscreenCanvas,
}
class ElementDouble extends EventTarget {
  isContentEditable = false
  constructor(readonly editable = false) {
    super()
  }
  closest(selector: string) {
    return this.editable && selector === 'input, textarea, select' ? this : null
  }
}
beforeEach(() => {
  useGallery.setState(original, true)
  useGallery.setState({
    sound: false,
    ready: false,
    importFiles: null,
  })
  Object.assign(globalThis, {HTMLElement: ElementDouble})
})
afterEach(() => Object.assign(globalThis, previous))
const file = () => new File(['pixels'], 'square.png', {type: 'image/png'})
test('imported images stand at the player’s feet, each further out, and go into the collection under the pause menu', async () => {
  Object.assign(globalThis, {
    createImageBitmap: async () => ({
      width: 64,
      height: 64,
      close() {},
    }),
    OffscreenCanvas: class {
      async convertToBlob() {
        return new Blob(['normalized'], {type: 'image/webp'})
      }
      getContext() {
        return {
          fillStyle: '',
          fillRect() {},
          drawImage() {},
        }
      }
    },
  })
  const importer = new ImageImporter(() => {})
  const arrivals = async (files: Array<File>, origin: Vec3, direction: Vec3) => {
    const before = new Set(useGallery.getState().portraits.map(portrait => portrait.id))
    bodyPose.center = [origin[0], origin[1] - 0.8, origin[2]]
    cameraPose.position = origin
    cameraPose.direction = direction
    await importer.import(files)
    return useGallery.getState().portraits.filter(portrait => !before.has(portrait.id))
  }
  const poses = {
    center: bodyPose.center,
    position: cameraPose.position,
    direction: cameraPose.direction,
  }
  try {
    useGallery.setState({portraits: []})
    // both stand at the feet, the second one further out
    const [first, second] = await arrivals([file(), file()], [4, 2.5, 5], [0, 0, -1])
    for (const arrived of [first, second]) {
      expect(arrived.hung).toBe(false)
      expect(arrived.velocity).toBeUndefined()
      expect(arrived.position[2]).toBeLessThan(5)
      expect(arrived.position[2]).toBeGreaterThan(4)
      expect(arrived.position[1]).toBeLessThan(2)
    }
    expect(second.position[2]).toBeLessThan(first.position[2])
    expect(useCollectionArrivals.getState().places).toEqual([])
    // under the pause menu: into the collection, known already, at the feet too, leading the collection in the order of the files that made it
    useGallery.setState({portraits: []})
    const release = worldClock.freeze()
    try {
      const broken = new File(['pixels'], 'broken.bmp', {type: 'image/bmp'})
      const collected = await arrivals([file(), broken, file()], [4, 2.5, -24], [0, 0, -1])
      expect(collected).toHaveLength(2)
      for (const arrived of collected) {
        expect(arrived.hung).toBe(false)
        expect(arrived.interacted).toBe(true)
        expect(arrived.position[2]).toBeLessThan(-24)
        expect(arrived.position[2]).toBeGreaterThan(-25)
      }
      expect(useCollectionArrivals.getState().places.map(place => place.id)).toEqual(collected.map(portrait => portrait.id))
    } finally {
      release()
      forgetArrivals()
    }
    const [unfrozen] = await arrivals([file()], [4, 2.5, -24], [0, 0, -1])
    expect(unfrozen.hung).toBe(false)
    expect(unfrozen.interacted).toBeUndefined()
    expect(useCollectionArrivals.getState().places).toEqual([])
  } finally {
    importer.dispose()
    bodyPose.center = poses.center
    cameraPose.position = poses.position
    cameraPose.direction = poses.direction
  }
})
test('unavailable navigation does not dispatch a visit', () => {
  const spy = spyOn(galleryEvents, 'dispatchEvent')
  try {
    viewPortrait('goose')
    expect(spy).not.toHaveBeenCalled()
  } finally {
    spy.mockRestore()
  }
})
test('only editable controls count as text input, not whole dialogs', () => {
  expect(isTextInput(new ElementDouble)).toBe(false)
  expect(isTextInput(new ElementDouble(true))).toBe(true)
  const content = new ElementDouble
  content.isContentEditable = true
  expect(isTextInput(content)).toBe(true)
})
test('a flight starts the fly mode and asks the player to fly there, without counting as a teleport', () => {
  const flights: Array<unknown> = []
  let teleports = 0
  const fly = (event: Event) => flights.push((event as CustomEvent).detail)
  const teleport = () => teleports++
  galleryEvents.addEventListener('fly', fly)
  galleryEvents.addEventListener('teleport', teleport)
  const flying = flyMode.active
  try {
    flyMode.active = false
    flyPlayer({position: [1, 2, 3]})
    expect(flyMode.active).toBe(true)
    flyPlayer()
    expect(flights).toEqual([{position: [1, 2, 3]}, {}])
    expect(teleports).toBe(0)
  } finally {
    flyMode.active = flying
    galleryEvents.removeEventListener('fly', fly)
    galleryEvents.removeEventListener('teleport', teleport)
  }
})
