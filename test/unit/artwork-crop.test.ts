import {expect, test} from 'bun:test'

import {Texture} from 'three/webgpu'

import {cropRequest, readCrop} from '../../src/lib/ai/cropDecision.ts'
import {cropSquare} from '../../src/lib/gallery/artworkCrop.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import FusionRecipe, {portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {PortalImage} from '../../src/lib/gallery/fusion/PortalCore.ts'

test('Liquid chooses a center on an 11 × 11 grid and an independent size, interpolated only among neighboring choices', () => {
  const {questions} = cropRequest('image')
  expect(Object.keys(questions.center.criteria)).toHaveLength(121)
  expect(questions.center.criteria.x0_y100).toBe('X = 0%, Y = 100%')
  expect(Object.keys(questions.side.criteria)).toHaveLength(10)
  expect(questions.side.criteria.s10).toBe('Side = 10%')
  const center = {
    type: 'choice',
    choice: 'x70_y20',
    probabilities: {
      x70_y20: 0.4,
      x80_y30: 0.1,
      x60_y30: 0.3,
      x10_y80: 0.2,
    },
  }
  const side = {
    type: 'choice',
    choice: 's40',
    probabilities: {
      s40: 0.6,
      s50: 0.2,
      s100: 0.2,
    },
  }
  const crop = readCrop({answers: {
    center,
    side,
  }})
  expect(crop.x).toBeCloseTo(0.675)
  expect(crop.y).toBeCloseTo(0.25)
  expect(crop.radius).toBeCloseTo(0.425)
  expect(() => readCrop({answers: {center}})).toThrow(TypeError)
  expect(() => readCrop({answers: {
    center,
    side: {
      ...side,
      choice: 's0',
    },
  }})).toThrow(TypeError)
  expect(() => readCrop({answers: {
    center: {
      ...center,
      type: 'refusal',
    },
    side,
  }})).toThrow(TypeError)
})
test('two portraits keep their own regions through the portal’s turns and marbling, but always contribute the whole image', async () => {
  const wide = {
    source: '/a.jxl',
    crop: {
      x: 0.75,
      y: 0.25,
      radius: 0.5,
    },
  }
  const tall = {
    source: '/b.jxl',
    crop: {
      x: 0,
      y: 1,
      radius: 0.25,
    },
  }
  const recipe = new FusionRecipe([portraitIngredient(wide), portraitIngredient(tall)])
  expect(recipe.looks).toEqual([wide, tall])
  expect(await recipe.images()).toEqual([wide.source, tall.source])
  const a = new Texture({
    width: 1600,
    height: 800,
  })
  const b = new Texture({
    width: 400,
    height: 800,
  })
  const first = new PortalImage
  const second = new PortalImage
  const {room} = feel.avatars.introduction
  first.show(a, wide.crop, room)
  second.show(b, tall.crop, room)
  expect(cropSquare(a.image, wide.crop)).toEqual({
    left: 1000,
    top: 0,
    side: 400,
  })
  // The grid keeps the literal square. The portal gives it room before fitting it back against the top edge.
  const wideRadius = 0.5 + 0.5 * room
  expect(first.region.value.x).toBeCloseTo(0.75)
  expect(first.region.value.y).toBeCloseTo(1 - wideRadius / 2)
  expect(first.region.value.z).toBeCloseTo(wideRadius / 2)
  expect(first.region.value.w).toBeCloseTo(wideRadius)
  expect(cropSquare(b.image, tall.crop)).toEqual({
    left: 0,
    top: 700,
    side: 100,
  })
  const tallRadius = 0.25 + 0.75 * room
  expect(second.region.value.x).toBeCloseTo(tallRadius / 2)
  expect(second.region.value.y).toBeCloseTo(tallRadius / 4)
  expect(second.region.value.z).toBeCloseTo(tallRadius)
  expect(second.region.value.w).toBeCloseTo(tallRadius / 2)
  // The result may use the very same texture or the next turn may show an orb.
  first.show(a)
  expect(first.region.value.toArray()).toEqual([0.5, 0.5, 0.5, 1])
  first.show()
  expect(first.region.value.toArray()).toEqual([0.5, 0.5, 1, 1])
  expect(a.offset.toArray()).toEqual([0, 0])
  expect(a.repeat.toArray()).toEqual([1, 1])
})
test('changing the portal framing keeps an interior subject centered and never widens a full crop', () => {
  const image = new Texture({
    width: 800,
    height: 800,
  })
  const avatar = new PortalImage
  const crop = {
    x: 0.375,
    y: 0.5,
    radius: 0.5,
  }
  avatar.show(image, crop, 0)
  expect(avatar.region.value.toArray()).toEqual([0.375, 0.5, 0.5, 0.5])
  avatar.show(image, crop, 0.3)
  expect(avatar.region.value.x).toBeCloseTo(crop.x)
  expect(avatar.region.value.z).toBeCloseTo(0.65)
  expect(crop.radius).toBe(0.5)
  avatar.show(image, {
    ...crop,
    radius: 1,
  }, 0.3)
  expect(avatar.region.value.toArray()).toEqual([0.5, 0.5, 1, 1])
})
test('only brewing uses the tighter, feathered overlay on the vortex', () => {
  expect(feel.avatars).toEqual({
    introduction: {
      room: 0.3,
      reach: 1,
      feather: 0.2,
      opacity: 1,
      blend: 'normal',
    },
    brewing: {
      room: 0,
      reach: 0.9,
      feather: 0.5,
      opacity: 0.8,
      blend: 'overlay',
    },
  })
  expect(feel.avatars.introduction).not.toBe(feel.avatars.brewing)
})
