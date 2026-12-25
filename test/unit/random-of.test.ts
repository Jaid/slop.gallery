import {expect, test} from 'bun:test'

import randomOf from '../../src/lib/randomOf.ts'

// Frames, moods, the Christmas orb and Upwelling lie the way these numbers have it, so another formula would rearrange them without any other test noticing.
test('the numbers approved designs are built on stay what they are', () => {
  expect(randomOf(0)).toBeCloseTo(0.8193117301, 8)
  expect(randomOf(1)).toBeCloseTo(0.1046824255, 8)
  expect(randomOf(7, 5)).toBeCloseTo(0.180687367, 8)
  expect(randomOf(61.83)).toBeCloseTo(0.0786115504, 8)
})
test('every index and every salt has a number of its own from 0 to 1, the same whenever it is asked for', () => {
  const rolls = Array.from({length: 1000}, (_, index) => [randomOf(index), randomOf(index, 2)]).flat()
  expect(rolls.every(roll => roll >= 0 && roll < 1)).toBeTrue()
  const different = new Set(rolls)
  expect(different.size).toBe(rolls.length)
  expect(randomOf(12, 3)).toBe(randomOf(12, 3))
})
