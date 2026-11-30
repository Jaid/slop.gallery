import {expect, test} from 'bun:test'

import StudioTuningModule from '../../src/lib/worldTuning/StudioTuningModule.ts'
import {studioDesign} from '../../src/rooms/studio/design.ts'
import {studioWallId, studioWallIds, studioWalls} from '../../src/rooms/studio/finishes.ts'
import sandbox from '../../src/worlds/sandbox/studio.ts'

const additions = ['zellige', 'grasscloth', 'fluted-walnut', 'rammed-earth', 'patinated-copper'] as const
test('the five new wall finishes join the Studio pool and its live selector without changing the default', async () => {
  const unique = new Set(additions)
  expect(unique.size).toBe(5)
  expect(studioWallId(0)).toBe('cell')
  const module = new StudioTuningModule(studioDesign(0, ''))
  const options = module.entries.get('walls')!.control!
  expect(options.kind).toBe('select')
  if (options.kind !== 'select') {
    throw new Error('Walls must be a select control.')
  }
  const walls = sandbox.walls.filter(wall => wall.room === 'studio')
  for (const id of additions) {
    expect(studioWallIds).toContain(id)
    expect(options.options).toContainEqual([id, studioWalls[id].title])
    expect(module.validate('walls', id)).toBe(id)
    const make = await studioWalls[id].load()
    const first = make()
    const second = make()
    const surface = first.surface(walls[0])
    expect(surface.isMaterial).toBe(true)
    expect(first.ceiling).toBe(surface)
    expect(second.surface(walls[0])).not.toBe(surface)
    for (const wall of walls) {
      expect(first.surface(wall)).toBe(surface)
      expect(first.trim(wall)).toBeUndefined()
    }
    let disposals = 0
    surface.addEventListener('dispose', () => disposals++)
    first.dispose()
    expect(disposals).toBe(1)
    second.dispose()
  }
  const rolled = new Set(Array.from({length: 300}, (_, index) => studioWallId(index + 1)))
  for (const id of additions) {
    expect(rolled.has(id)).toBe(true)
  }
})
