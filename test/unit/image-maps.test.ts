import type {Glance, Pixels} from '../../src/canvas_materials/lib/imageMaps.ts'

import {describe, expect, test} from 'bun:test'

import answerRoles, {glance, mapRecognizers, rolesOf} from '../../src/canvas_materials/lib/imageMaps.ts'

/** A picture of 64 × 64 pixels, each as `paint` says for where it lies. */
const painted = (paint: (x: number, y: number) => [number, number, number, number]): Pixels => {
  const width = 64
  const height = 64
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set(paint(x, y), (y * width + x) * 4)
    }
  }
  return {
    data,
    width,
    height,
  }
}
/** a sunny picture of a red house on a green meadow under a blue sky */
const picture = painted((x, y) => {
  if (y < 24) {
    return [90, 150, 230, 255]
  }
  return x > 20 && x < 44 && y < 48 ? [190, 40, 30, 255] : [60, 170, 70, 255]
})
/** a dark picture of the same in a black and white photograph */
const nightPhoto = painted((x, y) => (x > 20 && x < 44 && y > 24 && y < 48 ? [90, 90, 90, 255] : [20, 20, 20, 255]))
/** the light map of a picture: a few bulbs in their colors on transparency, which hides gray beneath */
const lightMap = painted((x, y) => (Math.hypot(x % 16 - 8, y - 32) < 3 ? [255, 60 + x, 20, 255] : [138, 138, 138, 0]))
/** the ghost map of a picture: a ghost in grays on black, its face darker within, and a wisp trailing off it */
const ghostMap = painted((x, y) => {
  const body = Math.hypot(x - 32, (y - 28) * 0.7) < 14
  const face = Math.hypot(x - 28, y - 22) < 2 || Math.hypot(x - 36, y - 22) < 2
  if (body) {
    return face ? [40, 40, 40, 255] : [235, 235, 235, 255]
  }
  return y > 44 && Math.abs(x - 32 - (y - 44)) < 3 ? [70, 70, 70, 255] : [3, 3, 3, 255]
})
/** the ghost map of a picture its ghosts crowd, their wisps over two thirds of it, black only in the gaps between them */
const crowdedGhostMap = painted(x => (x % 3 ? [150 + x, 150 + x, 150 + x, 255] : [6, 6, 6, 255]))
/** a black and white photograph of an overcast day, gray all over and hardly black anywhere */
const overcastPhoto = painted((x, y) => (y < 20 ? [200, 200, 200, 255] : (x < 32 ? [110, 110, 110, 255] : [60, 60, 60, 255])))
const sights = {
  picture: glance(picture),
  nightPhoto: glance(nightPhoto),
  lightMap: glance(lightMap),
  ghostMap: glance(ghostMap),
  crowdedGhostMap: glance(crowdedGhostMap),
  overcastPhoto: glance(overcastPhoto),
}
/** Blobs standing for the images whose glances `glances` are, so answerRoles never decodes. */
const answer = (...glances: Array<Glance | undefined>) => {
  const images = glances.map((_, index) => new Blob([`image ${index}`], {type: 'image/png'}))
  const looked: Array<Blob> = []
  const glanceOf = (image: Blob) => {
    looked.push(image)
    const seen = glances[images.indexOf(image)]
    return seen ? Promise.resolve(seen) : Promise.reject(new Error('undecodable'))
  }
  return {
    images,
    looked,
    glanceOf,
  }
}
describe('image maps', () => {
  test('a glance lays an image over black and tells how much of it is nearly black and how much of the rest colored', () => {
    expect(sights.picture.black).toBe(0)
    expect(sights.picture.colored).toBe(1)
    // The transparent gray under the light map counts as black.
    expect(sights.lightMap.black).toBeGreaterThan(0.9)
    expect(sights.lightMap.colored).toBe(1)
    expect(sights.ghostMap.black).toBeGreaterThan(0.5)
    expect(sights.ghostMap.colored).toBe(0)
    expect(sights.nightPhoto.colored).toBe(0)
  })
  test('each kind of map is told from a picture by how black and how colorless it is', () => {
    expect(mapRecognizers.light(sights.lightMap)).toBe(sights.lightMap.black)
    expect(mapRecognizers.ghost(sights.ghostMap)).toBeNumber()
    for (const kind of ['light', 'ghost'] as const) {
      expect(mapRecognizers[kind](sights.picture)).toBeUndefined()
    }
    // A light map is colored, unlike a ghost map.
    expect(mapRecognizers.ghost(sights.lightMap)).toBeUndefined()
    // A dark black and white photograph passes for a ghost map, blacker still, so ghost maps all score alike.
    expect(sights.nightPhoto.black).toBeGreaterThan(sights.ghostMap.black)
    expect(mapRecognizers.ghost(sights.nightPhoto)).toBe(mapRecognizers.ghost(sights.ghostMap))
    // A ghost map its ghosts crowd is only a third black, a gray photograph hardly black at all.
    expect(sights.crowdedGhostMap.black).toBeCloseTo(1 / 3, 1)
    expect(mapRecognizers.ghost(sights.crowdedGhostMap)).toBe(mapRecognizers.ghost(sights.ghostMap))
    expect(sights.overcastPhoto.colored).toBe(0)
    expect(mapRecognizers.ghost(sights.overcastPhoto)).toBeUndefined()
  })
  test('each kind asked for takes the image it fits best, the picture the last other one before the first map', () => {
    const {picture: seen, lightMap: lights, ghostMap: ghosts} = sights
    expect(rolesOf([seen, ghosts], ['ghost'])).toEqual({
      maps: {ghost: 1},
      picture: 0,
    })
    expect(rolesOf([ghosts, seen], ['ghost'])).toEqual({
      maps: {ghost: 0},
      picture: 1,
    })
    // the same picture twice, the second drawn right before the map
    expect(rolesOf([seen, seen, lights], ['light'])).toEqual({
      maps: {light: 2},
      picture: 1,
    })
    // Of several that may be the map, the last one is, as the model draws it after the picture, unless one is far blacker, like a light map.
    expect(rolesOf([sights.nightPhoto, ghosts], ['ghost'])).toEqual({
      maps: {ghost: 1},
      picture: 0,
    })
    expect(rolesOf([lights, {
      black: 0.8,
      colored: 1,
    }], ['light'])).toEqual({
      maps: {light: 0},
      picture: 1,
    })
    // A ghost map asked for in vain leaves the first image the picture.
    expect(rolesOf([seen, seen], ['ghost'])).toEqual({
      maps: {},
      picture: 0,
    })
    // A map of another kind than asked for is no map, and one that can’t be decoded neither.
    expect(rolesOf([seen, lights], ['ghost'])).toEqual({
      maps: {},
      picture: 0,
    })
    expect(rolesOf([seen, undefined], ['ghost'])).toEqual({
      maps: {},
      picture: 0,
    })
    expect(rolesOf([seen, lights, ghosts], ['light', 'ghost'])).toEqual({
      maps: {
        light: 1,
        ghost: 2,
      },
      picture: 0,
    })
    // Of two images, one is always left for the picture, even where both might be maps.
    expect(rolesOf([lights, ghosts], ['light', 'ghost'])).toEqual({
      maps: {light: 0},
      picture: 1,
    })
  })
  test('the director gets the picture and the maps asked for as they came, looking at none where there is only one image or no map asked for', async () => {
    const asked = answer(sights.picture, sights.ghostMap)
    expect(await answerRoles(asked.images, ['ghost'], {glanceOf: asked.glanceOf})).toEqual({
      maps: {ghost: asked.images[1]},
      picture: asked.images[0],
    })
    expect(asked.looked).toEqual(asked.images)
    const unasked = answer(sights.ghostMap, sights.picture)
    expect(await answerRoles(unasked.images, [], {glanceOf: unasked.glanceOf})).toEqual({
      maps: {},
      picture: unasked.images[0],
    })
    expect(await answerRoles(unasked.images.slice(0, 1), ['ghost'], {glanceOf: unasked.glanceOf})).toEqual({
      maps: {},
      picture: unasked.images[0],
    })
    expect(unasked.looked).toEqual([])
    const broken = answer(sights.picture, undefined)
    expect(await answerRoles(broken.images, ['ghost'], {glanceOf: broken.glanceOf})).toEqual({
      maps: {},
      picture: broken.images[0],
    })
    expect(answerRoles([], ['ghost'], {glanceOf: broken.glanceOf})).rejects.toThrow('without an image')
  })
  test('a service’s first image is the picture, even one darker than its map, and the next the map of its kind as far as it looks like one', async () => {
    const service = answer(sights.nightPhoto, sights.ghostMap)
    expect(await answerRoles(service.images, ['ghost'], {
      glanceOf: service.glanceOf,
      pictureFirst: true,
    })).toEqual({
      maps: {ghost: service.images[1]},
      picture: service.images[0],
    })
    // Only the map is glanced at.
    expect(service.looked).toEqual([service.images[1]])
    for (const drawn of [sights.picture, sights.lightMap, undefined]) {
      const unlike = answer(sights.picture, drawn)
      expect(await answerRoles(unlike.images, ['ghost'], {
        glanceOf: unlike.glanceOf,
        pictureFirst: true,
      })).toEqual({
        maps: {},
        picture: unlike.images[0],
      })
    }
    const lit = answer(sights.picture, sights.lightMap)
    expect(await answerRoles(lit.images, ['light'], {
      glanceOf: lit.glanceOf,
      pictureFirst: true,
    })).toEqual({
      maps: {light: lit.images[1]},
      picture: lit.images[0],
    })
  })
})
