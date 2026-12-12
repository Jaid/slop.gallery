import type {Tween, TweenCurve} from '../../src/lib/tweens.ts'

import {describe, expect, test} from 'bun:test'

import {ease, elasticCurves, superellipse, tweenCurves} from '../../src/lib/tweens.ts'

/** the tween of the curve, as elastic and as bent as told */
const tween = (curve: TweenCurve, shape: Partial<Pick<Tween, 'elasticness' | 'superellipse'>> = {}): Tween => ({
  curve,
  elasticness: 0.1,
  superellipse: 1,
  ...shape,
})
/** where the tween is along its while, in thousandths */
const wayOf = (told: Tween) => Array.from({length: 1001}, (_, step) => ease(told, step / 1000))
describe('tweens', () => {
  test('every curve leaves its start and comes to its end by the end of its while, staying there after, but the coast, which has come 95% of the way and creeps on toward it', () => {
    for (const curve of tweenCurves) {
      const told = tween(curve)
      expect(ease(told, 0)).toBe(0)
      if (curve === 'coast') {
        expect(ease(told, 1)).toBeCloseTo(0.95, 12)
        expect(ease(told, 2)).toBeCloseTo(0.9975, 12)
        expect(ease(told, 2)).toBeLessThan(1)
      } else {
        expect(ease(told, 1)).toBeCloseTo(1, 12)
        expect(ease(told, 3)).toBeCloseTo(1, 12)
      }
      expect(ease(told, -1)).toBe(0)
    }
  })
  test('the coast is fastest as it leaves and brakes ever harder, never past its end', () => {
    const way = wayOf(tween('coast'))
    const steps = way.slice(1).map((share, index) => share - way[index])
    expect(steps.every((step, index) => step > 0 && (index === 0 || step < steps[index - 1]))).toBe(true)
  })
  test('the superellipse bends as CSS’s superellipse() bends a corner: a straight line at 0, a quarter circle at 1, squarer toward infinity, jumping to its end at once, and the other way round below 0, jumping there only at the end', () => {
    for (const t of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      expect(superellipse(t, 0)).toBeCloseTo(t, 12)
      // round: the quarter of the circle about the corner where its start meets its end
      expect(superellipse(t, 1) ** 2 + (1 - t) ** 2).toBeCloseTo(1, 12)
      // scoop: the corner turned inside out, the curve mirrored about the line
      expect(superellipse(t, -1) ** 0.5 + (1 - t) ** 0.5).toBeCloseTo(1, 12)
    }
    // squircle: 2 to the 2 = 4
    expect(superellipse(0.3, 2) ** 4 + 0.7 ** 4).toBeCloseTo(1, 12)
    // Nearly square, it is all but there at once; nearly a notch, it all but holds still until the end.
    expect(superellipse(0.05, 4)).toBeGreaterThan(0.95)
    expect(superellipse(0.95, -4)).toBeLessThan(1e-6)
    // The squarer, the sooner it gets there.
    const ks = [-4, -2, -1, 0, 1, 2, 4]
    for (const t of [0.2, 0.5, 0.8]) {
      const shares = ks.map(k => superellipse(t, k))
      expect(shares.slice(1).every((share, index) => share > shares[index])).toBe(true)
    }
    expect(ease(tween('superellipse', {superellipse: 2}), 0.3)).toBe(superellipse(0.3, 2))
  })
  test('without elasticness, no elastic curve swings past its end or bounces back off it, and with it, the pop peaks past it by as much', () => {
    for (const curve of elasticCurves) {
      const way = wayOf(tween(curve, {elasticness: 0}))
      expect(Math.max(...way)).toBeLessThanOrEqual(1 + 1e-12)
      expect(way.every((share, index) => index === 0 || share >= way[index - 1] - 1e-12)).toBe(true)
    }
    expect(Math.max(...wayOf(tween('pop', {elasticness: 0.3})))).toBeCloseTo(1.3, 3)
    expect(Math.max(...wayOf(tween('linear', {elasticness: 0.3})))).toBe(1)
  })
})
