import {expect, test} from 'bun:test'

import {climaxMoment, confluence, impact, reboundWarp, resultCurves, resultScale} from '../../src/lib/gallery/fusion/climax.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {backFor} from '../../src/lib/tweens.ts'

const success = {
  kind: 'success',
  at: 12,
} as const
test('a fusion is in its climax from its success on and after it once the result flipped out, and in neither before or when it fails', () => {
  expect(climaxMoment(11, success, undefined, fusionTiming)).toEqual({})
  expect(climaxMoment(12 + fusionTiming.climax / 2, success, undefined, fusionTiming).progress).toBeCloseTo(0.5)
  const emergedAt = success.at + fusionTiming.climax
  expect(climaxMoment(emergedAt + 0.5, success, emergedAt, fusionTiming).after).toBeCloseTo(0.5)
  expect(climaxMoment(14, {
    kind: 'failure',
    at: 12,
  }, undefined, fusionTiming)).toEqual({})
})
test('the warp pulls the room in through the climax, blasts it out as the result flips out and lets go of it again', () => {
  expect(reboundWarp({})).toBeUndefined()
  expect(reboundWarp({progress: 0.9})!.pull).toBeGreaterThan(0.5)
  expect(reboundWarp({after: 0})!.pull).toBeLessThan(0)
  expect(reboundWarp({after: 1.5})).toBeUndefined()
})
test('the result has crystallized out of the confluence by the time it flips out, which ends the marbling', () => {
  expect(confluence({})).toBeUndefined()
  expect(confluence({progress: 0.3})!.crystal).toBe(0)
  expect(confluence({progress: 1})!.crystal).toBeGreaterThan(1)
  expect(confluence({after: 0.1})!.marble).toBe(0)
})
test('the blow eases off with distance and comes to rest at last', () => {
  const near = impact({after: 0.05}, 2)!
  const far = impact({after: 0.05}, 20)!
  expect(far.shake).toBeGreaterThan(0)
  expect(far.shake).toBeLessThan(near.shake)
  const settled = impact({after: 1.499}, 2)!
  expect(settled.bloom).toBeCloseTo(1)
  expect(settled.shake).toBeCloseTo(0)
  expect(impact({after: 1.5}, 2)).toBeUndefined()
})
/** Runs `check` with the feel growing the result as `growing` says, and as the game has it again after. */
const growing = (values: Partial<Pick<typeof feel, 'resultCurve' | 'resultElasticness' | 'resultGrowth' | 'resultStartSize'>>, check: () => void) => {
  const {resultCurve, resultElasticness, resultGrowth, resultStartSize} = feel
  Object.assign(feel, values)
  try {
    check()
  } finally {
    Object.assign(feel, {
      resultCurve,
      resultElasticness,
      resultGrowth,
      resultStartSize,
    })
  }
}
/** how far along its way the result has grown at each thousandth of its growth, as the feel has it now */
const wayOf = () => {
  const {resultGrowth, resultStartSize} = feel
  return Array.from({length: 1001}, (_, step) => (resultScale(resultGrowth * step / 1000) - resultStartSize) / (1 - resultStartSize))
}
/** the shares where the way turns from rising to falling, or back, after it set off */
const turnsOf = (way: ReadonlyArray<number>) => way.slice(1, -1).filter((share, index) => (share - way[index]) * (way[index + 2] - share) < 0)
/** the shares where the way turns from falling to rising */
const lowsOf = (way: ReadonlyArray<number>) => way.slice(1, -1).filter((share, index) => share < way[index] && way[index + 2] > share)
test('the result flips out as big as the feel has it and grows to its size over its growth along every curve, also without any growth at all', () => {
  for (const resultCurve of resultCurves) {
    for (const [resultStartSize, resultGrowth, resultElasticness] of [[0, 0.4, 0.1], [0.3, 1.2, 0.35], [1.6, 6, 1]] as const) {
      growing({
        resultCurve,
        resultElasticness,
        resultGrowth,
        resultStartSize,
      }, () => {
        expect(resultScale(0)).toBeCloseTo(resultStartSize, 12)
        expect(resultScale(resultGrowth)).toBeCloseTo(1, 12)
        expect(resultScale(resultGrowth + 5)).toBeCloseTo(1, 12)
        expect(wayOf().every(Number.isFinite)).toBe(true)
      })
    }
    growing({
      resultCurve,
      resultGrowth: 0,
    }, () => expect(resultScale(0)).toBe(1))
  }
})
test('the pop and the smooth curve swing past the result’s size once, by its elasticness, the pop fastest at first and the smooth slowly', () => {
  for (const resultCurve of ['pop', 'smooth'] as const) {
    for (const [resultStartSize, resultElasticness] of [[0, 0.1], [0.3, 0.35], [1.6, 1]] as const) {
      growing({
        resultCurve,
        resultElasticness,
        resultGrowth: 2,
        resultStartSize,
      }, () => {
        const way = wayOf()
        const peak = Math.max(...way)
        expect(peak - 1).toBeCloseTo(resultElasticness, 4)
        expect(turnsOf(way)).toEqual([peak])
      })
    }
  }
  growing({resultElasticness: 0.1}, () => {
    growing({resultCurve: 'pop'}, () => expect(wayOf()[200]).toBeCloseTo(0.7058, 3))
    growing({resultCurve: 'smooth'}, () => expect(wayOf()[200]).toBeLessThan(0.3))
  })
  // Without any elasticness, they ease into its size: the pop as the cubic ease-out.
  growing({
    resultCurve: 'pop',
    resultElasticness: 0,
    resultGrowth: 1,
  }, () => {
    expect(resultScale(0.2)).toBeCloseTo(1 - 0.8 ** 3, 12)
    expect(turnsOf(wayOf())).toEqual([])
    expect(Math.max(...wayOf())).toBeLessThanOrEqual(1)
  })
})
test('the spring swings past the result’s size by its elasticness and wobbles around it, the more often the more elastic, until it rests by the end', () => {
  const swings = (resultElasticness: number) => {
    let turns: Array<number> = []
    growing({
      resultCurve: 'spring',
      resultElasticness,
      resultGrowth: 1,
    }, () => {
      turns = turnsOf(wayOf())
    })
    return turns
  }
  for (const elasticness of [0.1, 0.3, 0.6]) {
    const turns = swings(elasticness)
    expect(turns[0] - 1).toBeCloseTo(elasticness, 3)
    // every swing smaller than the one before, to either side of its size in turn
    expect(turns.every((share, index) => index === 0 || Math.abs(share - 1) < Math.abs(turns[index - 1] - 1) && (share - 1) * (turns[index - 1] - 1) < 0)).toBe(true)
  }
  expect(swings(0.6).length).toBeGreaterThan(swings(0.3).length)
  expect(swings(0.3).length).toBeGreaterThan(1)
  // At its most, it swings 90% past, and without any elasticness never past its size.
  expect(swings(1)[0] - 1).toBeCloseTo(0.9, 2)
  growing({
    resultCurve: 'spring',
    resultElasticness: 0,
  }, () => {
    expect(turnsOf(wayOf())).toEqual([])
    expect(Math.max(...wayOf())).toBeLessThanOrEqual(1)
  })
})
test('the bounce drops into the result’s size ever faster and bounces back off it three times, the first as far as its elasticness, never past it', () => {
  for (const resultElasticness of [0.1, 0.25, 1]) {
    growing({
      resultCurve: 'bounce',
      resultElasticness,
      resultGrowth: 1,
    }, () => {
      const way = wayOf()
      expect(Math.max(...way)).toBeLessThanOrEqual(1 + 1e-12)
      const lows = lowsOf(way)
      expect(lows).toHaveLength(3)
      expect(1 - lows[0]).toBeCloseTo(resultElasticness, 3)
      expect(lows.every((share, index) => index === 0 || 1 - share < 1 - lows[index - 1] || resultElasticness === 1)).toBe(true)
      // It rises ever faster until it first reaches its size, from where it falls back, but for the step the arrival lies in.
      const first = way.findIndex((share, index) => index > 0 && share < way[index - 1])
      const steps = way.slice(1, first - 1).map((share, index) => share - way[index])
      expect(steps.every((step, index) => index === 0 || step > steps[index - 1] - 1e-12)).toBe(true)
    })
  }
  growing({
    resultCurve: 'bounce',
    resultElasticness: 0,
    resultGrowth: 1,
  }, () => {
    expect(resultScale(0.5)).toBeCloseTo(0.25, 12)
    expect(Math.max(...wayOf())).toBeLessThanOrEqual(1)
  })
})
test('a tenth of overshoot takes the classic back ease’s constant', () => {
  expect(backFor(0.1)).toBeCloseTo(1.70158, 4)
  expect(backFor(0)).toBe(0)
})
