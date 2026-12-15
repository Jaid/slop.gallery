import {expect, test} from 'bun:test'

import makeSeed, {maximumSeed} from 'make-seed'

import {narratorCharacter, narratorTraits, narratorVoice, narratorVoices} from '../../src/lib/audio/narratorCharacter.ts'
import {defaultSeed, effectiveSeed, environmentRandom, isDefaultSeed, isSeed, parseSeed, readSeedOverride} from '../../src/lib/environmentSeed.ts'
import RolledPromptOrb from '../../src/orbs/base/RolledPromptOrb.ts'
import {orbs, promptOrbs} from '../../src/orbs/index.ts'

test('?seed resolves supplied seeds into the game range and ignores a bare or absent flag', () => {
  expect(readSeedOverride('?seed=1')).toBe(1)
  expect(readSeedOverride('https://slop.gallery/?graphics=fast&seed=0')).toBe(0)
  expect(readSeedOverride(`?seed=${maximumSeed}`)).toBe(maximumSeed)
  for (const value of ['Hanover', '-1', '1564501177', '9007199254740993', String(maximumSeed + 1)]) {
    expect(readSeedOverride(`?seed=${value}`)).toBe(makeSeed(value))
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
const rolledPromptOrbs = promptOrbs.filter(orb => orb instanceof RolledPromptOrb)
for (const orb of rolledPromptOrbs) {
  test(`the ${orb.title}’s rolled prompt names 3 to 5 of its adjectives in their order, never two synonyms, the same for the same seed, and its prompt goes on to what it asks of the answer`, () => {
    const pool = orb.adjectives.flat()
    const distinctPool = new Set(pool)
    expect(distinctPool.size).toBe(pool.length)
    const entryOf = (adjective: string) => orb.adjectives.findIndex(entry => (typeof entry === 'string' ? entry === adjective : entry.includes(adjective)))
    expect(orb.prompt(1)).toBe(orb.prompt(1))
    const counts = new Set<number>
    const named = new Set<string>
    for (let seed = 0; seed < 500; seed++) {
      const prompt = orb.rolledPrompt(seed)
      expect(orb.prompt(seed)).toBe(orb.guidance === undefined ? prompt : `${prompt}\n\n${orb.guidance}`)
      expect(prompt.startsWith(orb.premise)).toBe(true)
      expect(prompt.endsWith('.')).toBe(true)
      const list = prompt.slice(prompt.indexOf(orb.change) + orb.change.length + 1, -1)
      const adjectives = list.replace(` ${orb.conjunction} `, ', ').split(', ')
      const entries = adjectives.map(entryOf)
      expect(entries).not.toContain(-1)
      // strictly rising entries keep the list’s order and rule out two synonyms of the same entry
      expect(entries).toEqual(entries.toSorted((a, b) => a - b))
      const distinct = new Set(entries)
      expect(distinct.size).toBe(entries.length)
      counts.add(adjectives.length)
      for (const adjective of adjectives) {
        named.add(adjective)
      }
    }
    expect(counts).toEqual(new Set([3, 4, 5]))
    expect(named).toEqual(distinctPool)
    const prompts = new Set(Array.from({length: 50}, (_, seed) => orb.rolledPrompt(seed)))
    expect(prompts.size).toBeGreaterThan(40)
  })
}
test('the orbs’ props are told apart by their ids', () => {
  const propIds = new Set(orbs.map(orb => orb.propId))
  expect(propIds.size).toBe(orbs.length)
})
test('the narrator’s character names 2 to 5 traits in their order, never two synonyms, one noun and maybe a suffix, the same for the same seed', () => {
  const pattern = /^(?<traits>[\w-]+(?: [\w-]+)*?) (?:art gallery director|commentary|narration|narrator)(?: (?:easily hooking the listener|easy to listen to|hooking the listeners|pleasant to listen to))?$/u
  const entryOf = (trait: string) => narratorTraits.findIndex(entry => (typeof entry === 'string' ? entry === trait : entry.includes(trait)))
  expect(narratorCharacter(1)).toBe(narratorCharacter(1))
  const counts = new Set<number>
  const named = new Set<string>
  for (let seed = 0; seed < 500; seed++) {
    const groups = pattern.exec(narratorCharacter(seed))!.groups!
    const picked = groups.traits.split(' ')
    expect(picked.length).toBeGreaterThanOrEqual(2)
    expect(picked.length).toBeLessThanOrEqual(5)
    const entries = picked.map(entryOf)
    expect(entries).not.toContain(-1)
    // strictly rising entries keep the list’s order and rule out two synonyms of the same entry
    expect(entries).toEqual(entries.toSorted((a, b) => a - b))
    const distinct = new Set(entries)
    expect(distinct.size).toBe(entries.length)
    counts.add(picked.length)
    for (const trait of picked) {
      named.add(trait)
    }
  }
  expect(counts).toEqual(new Set([2, 3, 4, 5]))
  expect(named).toEqual(new Set(narratorTraits.flat()))
  const characters = new Set(Array.from({length: 50}, (_, seed) => narratorCharacter(seed)))
  expect(characters.size).toBeGreaterThan(40)
})
test('the seed picks every narrator voice, the same for the same seed', () => {
  expect(narratorVoice(1)).toBe(narratorVoice(1))
  const voices = new Set(Array.from({length: 200}, (_, seed) => narratorVoice(seed)))
  expect(voices).toEqual(new Set(narratorVoices))
})
