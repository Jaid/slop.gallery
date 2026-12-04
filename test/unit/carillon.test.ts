import {describe, expect, test} from 'bun:test'

import {bells, bellSeat, cadence, clearance, flight} from '../../src/party_effects/carillon/score.ts'
import {partyEffects} from '../../src/party_effects/index.ts'

const effect = partyEffects.carillon
describe('Christmas carillon', () => {
  test('the bells reach their seats before the carol and ring from treble to bass', () => {
    expect(bells).toHaveLength(8)
    for (const [index, bell] of bells.entries()) {
      expect(bell.enter + flight.opening).toBeLessThan(bell.strike)
      expect(bell.seat[2]).toBeGreaterThan(0)
      if (index === 0) {
        continue
      }
      expect(bell.strike).toBeGreaterThan(bells[index - 1].strike)
      expect(bell.frequency).toBeLessThan(bells[index - 1].frequency)
      expect(bell.size).toBeGreaterThan(bells[index - 1].size)
    }
    const tonic = bells.at(-1)!
    expect(bells[0].frequency).toBeCloseTo(tonic.frequency * 2, 9)
    expect(cadence).toBe(tonic.strike)
    const chord = bells.filter(note => note.harmonizes).map(({frequency}) => Math.round(12 * Math.log2(frequency / tonic.frequency)))
    expect(chord).toEqual([12, 7, 4])
    expect(flight.echo).toBeLessThan(flight.ringing)
    expect(effect.duration).toBe(Math.max(...bells.map(bell => bell.strike + flight.ringing + flight.closing)))
  })
  test('all of the bells, crystals and ribbon spans use one mesh', () => {
    const sprites = effect.createSprites()
    try {
      expect(sprites.count).toBe(3 * bells.length - 1)
      expect(sprites.material.forceSinglePass).toBe(true)
      expect(sprites.children).toBeEmpty()
    } finally {
      sprites.dispose()
    }
  })
  test('film bounds keep every remaining note in view, even for an effect right on the floor, then close in on the return', () => {
    for (const floor of [-2, 0, 0.3]) {
      for (const since of [0, effect.duration / 2, bells.at(-1)!.strike]) {
        const extent = effect.extent(floor, since)
        const min = [0, 1, 2].map(axis => Math.min(...extent.map(p => p[axis])))
        const max = [0, 1, 2].map(axis => Math.max(...extent.map(p => p[axis])))
        expect(min[1]).toBeGreaterThanOrEqual(floor)
        for (const bell of bells) {
          const seat = bellSeat(bell, floor)
          // Raising the low end must not flatten the run of bells into a row.
          expect(seat[1] - bell.seat[1]).toBeCloseTo(bellSeat(bells[0], floor)[1] - bells[0].seat[1], 9)
          const pad = clearance * bell.size
          expect(seat[1] - pad).toBeGreaterThanOrEqual(floor - 1e-9)
          for (const [axis, value] of seat.entries()) {
            expect(value - pad).toBeGreaterThanOrEqual(min[axis] - 1e-9)
            expect(value + pad).toBeLessThanOrEqual(max[axis] + 1e-9)
          }
        }
      }
      for (const [x, y, z] of effect.extent(floor, effect.duration - 0.01)) {
        expect(Math.hypot(x, y - Math.max(0, floor), z)).toBeLessThan(0.01)
      }
      expect(effect.extent(floor, effect.duration)).toEqual([])
    }
  })
})
