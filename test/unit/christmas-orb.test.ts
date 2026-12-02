import {expect, test} from 'bun:test'

import {christmasOrb} from '../../src/orbs/index.ts'
import {partyEffects} from '../../src/party_effects/index.ts'
import {clearance, fading, flight, garland, release, ripple, topper} from '../../src/party_effects/star-tree/garland.ts'

test('the last bell seats the topper before any stars lift off; the portal stays open until the tree is gone', () => {
  const effect = partyEffects[christmasOrb.effect]
  const last = Math.max(...garland.map(star => star.delay))
  expect(last).toBe(topper.delay)
  expect(topper.seat[1]).toBe(Math.max(...garland.map(star => star.seat[1])))
  expect(last + flight).toBeLessThan(release)
  expect(effect.duration).toBe(release + last * ripple + fading)
  const sprites = effect.createSprites()
  try {
    expect(sprites.count).toBe(garland.length)
    // Even at a portal on the floor, no folded star sinks through it or flies into the wall behind the portal. The stars grow from zero as they fly out.
    for (const star of garland) {
      for (const floor of [0, -0.5, -2]) {
        const lift = Math.max(0, floor + clearance)
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const arc = 2 * t * (1 - t)
          const y = arc * star.control[1] + t * t * star.seat[1] + t * lift
          const z = arc * star.control[2] + t * t * star.seat[2]
          expect(y - t * star.radius).toBeGreaterThanOrEqual(floor)
          expect(z - t * star.radius).toBeGreaterThanOrEqual(0)
        }
        expect(star.loose[1] + lift - star.radius).toBeGreaterThan(floor)
      }
    }
  } finally {
    sprites.dispose()
  }
})
