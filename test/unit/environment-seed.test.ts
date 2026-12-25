import {expect, spyOn, test} from 'bun:test'

import {defaultSeed, effectiveSeed, environmentRandom, isDefaultSeed, isSeed, makeGameSeed, maximumSeed, parseSeed, readSeedOverride} from '../../src/lib/environmentSeed.ts'
import {orbs} from '../../src/orbs/index.ts'

test('?seed resolves supplied seeds into the game range and ignores a bare or absent flag', () => {
  expect(readSeedOverride('?seed=1')).toBe(1)
  expect(readSeedOverride('https://slop.gallery/?graphics=fast&seed=0')).toBe(0)
  expect(readSeedOverride(`?seed=${maximumSeed}`)).toBe(maximumSeed)
  for (const [value, seed] of [
    ['Hanover', 54_911],
    ['2.5', 53_546],
    ['-1', 65_535],
    ['1564501177', 25_785],
    ['9007199254740993', 1],
    ['65537', 1],
  ] as const) {
    expect(readSeedOverride(`?seed=${value}`)).toBe(seed)
  }
  expect(readSeedOverride('?seed')).toBeUndefined()
  expect(readSeedOverride('?seed=')).toBeUndefined()
  expect(readSeedOverride('')).toBeUndefined()
  expect(parseSeed(7)).toBe(7)
  expect(parseSeed('65537')).toBeUndefined()
  expect(isSeed(7)).toBe(true)
  expect(isSeed('7')).toBe(false)
  expect(isSeed(-1)).toBe(false)
})
test('a game seed never comes out as the 0 of the default environment', () => {
  using random = spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView>(array: T) => array)
  expect(makeGameSeed()).toBe(maximumSeed)
  expect(random).toHaveBeenCalledTimes(1)
  expect(readSeedOverride(`?seed=${2 * maximumSeed}`)).toBe(maximumSeed)
  expect(readSeedOverride(`?seed=${maximumSeed + 1}`)).toBe(1)
  expect(readSeedOverride('?seed=-1')).toBe(maximumSeed - 1)
})
test('an override wins over the stored seed', () => {
  expect(effectiveSeed(9, 5)).toBe(5)
  expect(effectiveSeed(9, undefined)).toBe(9)
})
test('only ?seed=0 asks for the default environment', () => {
  expect(defaultSeed).toBe(0)
  expect(isDefaultSeed(0)).toBe(true)
  expect(isDefaultSeed(1)).toBe(false)
  expect(isDefaultSeed(readSeedOverride('?seed=0')!)).toBe(true)
})
test('the environment’s rolls depend only on the seed and the ID, never on call order', () => {
  const ids = ['narrator-voice', 'narrator-character', 'vesper']
  const rollOf = (seed: number, id: string) => environmentRandom(seed).makeChild(id).roll()
  const forward = ids.map(id => rollOf(1, id))
  const backward = ids.toReversed().map(id => rollOf(1, id)).toReversed()
  expect(backward).toEqual(forward)
  expect(rollOf(2, ids[0])).not.toBe(rollOf(1, ids[0]))
  expect(rollOf(1, ids[0])).not.toBe(rollOf(1, ids[1]))
  expect(environmentRandom(1).seed).toBe(1)
})
test('the orbs’ props are told apart by their ids', () => {
  const propIds = new Set(orbs.map(orb => orb.propId))
  expect(propIds.size).toBe(orbs.length)
})
