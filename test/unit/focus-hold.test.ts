import {afterEach, expect, test} from 'bun:test'

import {ConstantAlphaFactor, CustomBlending, OneMinusSrcAlphaFactor, SrcAlphaFactor} from 'three/webgpu'

import LimestoneFountainMist from '../../src/fountains/limestone/LimestoneFountainMist.ts'
import LimestoneFountainSpray from '../../src/fountains/limestone/LimestoneFountainSpray.ts'
import LimestoneFountainWaterMaterial from '../../src/fountains/limestone/LimestoneFountainWaterMaterial.ts'
import MarbleFountainSpray from '../../src/fountains/marble/MarbleFountainSpray.ts'
import MarbleFountainWaterMaterial from '../../src/fountains/marble/MarbleFountainWaterMaterial.ts'
import {focusHoldAlpha, focusHoldBlending, holdFocus} from '../../src/lib/rendering/focusHold.ts'
import {setInspectionFocus} from '../../src/lib/rendering/playerView.ts'

/** the alpha the blending leaves in a target whose alpha was `below`, under a fragment of the given opacity */
const alphaOver = (below: number, opacity: number, constant: number) => constant * opacity + below * (1 - opacity)
afterEach(() => {
  setInspectionFocus(0, 1, 0)
})
test('the focus hold blends colors like normal blending and leaves the target’s alpha at 1 until it holds', () => {
  expect(focusHoldBlending).toEqual({
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: ConstantAlphaFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
    blendAlpha: 1,
  })
  for (const opacity of [0, 0.42, 1]) {
    expect(alphaOver(1, opacity, 1)).toBeCloseTo(1)
    expect(alphaOver(1, opacity, 0)).toBeCloseTo(1 - opacity)
  }
  // Two sheets one behind the other leave the share neither covers.
  expect(alphaOver(alphaOver(1, 0.5, 0), 0.5, 0)).toBeCloseTo(0.25)
})
test('a surface holds the focus only while one is on and it lies within its distance, and lets go over a meter', () => {
  expect(focusHoldAlpha(2)).toBe(1)
  setInspectionFocus(1, 9, 0)
  expect(focusHoldAlpha(2)).toBe(0)
  expect(focusHoldAlpha(9)).toBe(0)
  expect(focusHoldAlpha(9.25)).toBeCloseTo(0.25)
  expect(focusHoldAlpha(10)).toBe(1)
  expect(focusHoldAlpha(40)).toBe(1)
  // While the focus fades out, the surface still holds what is left of it.
  setInspectionFocus(0.01, 9, 0)
  expect(focusHoldAlpha(2)).toBe(0)
  setInspectionFocus(0, 9, 0)
  expect(focusHoldAlpha(2)).toBe(1)
})
test('the fountains’ water without depth of its own holds the focus, and what has depth behind it or is soft anyway does not', () => {
  const held = [new MarbleFountainWaterMaterial(true, true), new LimestoneFountainWaterMaterial(true, true)]
  const free = [new MarbleFountainWaterMaterial(false, true), new MarbleFountainWaterMaterial(false, false), new LimestoneFountainWaterMaterial(false, true)]
  const sprays = [new MarbleFountainSpray(8), new LimestoneFountainSpray(8)]
  const mist = new LimestoneFountainMist(8)
  try {
    for (const material of [...held, ...sprays.map(spray => spray.material)]) {
      expect(material, material.name).toMatchObject(focusHoldBlending)
      expect(material.transparent, material.name).toBe(true)
      expect(material.depthWrite, material.name).toBe(false)
    }
    for (const spray of sprays) {
      // eslint-disable-next-line typescript/unbound-method -- compared, not called
      expect(spray.onBeforeRender).toBe(holdFocus)
    }
    for (const material of [...free, mist.material]) {
      expect(material.blending, material.name).not.toBe(CustomBlending)
    }
    // eslint-disable-next-line typescript/unbound-method -- compared, not called
    expect(mist.onBeforeRender).not.toBe(holdFocus)
  } finally {
    for (const disposable of [...held, ...free, ...sprays, mist]) {
      disposable.dispose()
    }
  }
})
