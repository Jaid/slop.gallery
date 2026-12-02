import {expect, test} from 'bun:test'

import {pyriteRounding, pyriteSize, pyriteSpacing} from '../../src/stones/lapis/LapisStoneMaterial.ts'
import {flakeCover, flakeHalo, flakePetal, flakeRadius, flakeShare, flakeSpacing} from '../../src/stones/obsidian/ObsidianStoneMaterial.ts'
import {ammoniteRadius, ammoniteSpacing, ammoniteThickness} from '../../src/stones/verona/VeronaStoneMaterial.ts'

// `nearestFeature` only searches the 2 × 2 × 2 cells nearest a point, so whatever a feature draws must stay within half a cell of the point it lies at, or it is cut off in a straight line where the search moves on to the next cells.
const halfCell = (spacing: number) => spacing / 2
test('a snowflake obsidian flake, with its farthest petal and its halo, stays within the cells searched for it', () => {
  const largest = flakeRadius.least + flakeRadius.range
  // The needles swell the edge by up to 8% on top of the petals.
  const farthestPetal = largest * (1 + flakePetal) * 1.08
  expect(farthestPetal).toBeLessThan(largest * flakeHalo)
  expect(largest * flakeHalo).toBeLessThanOrEqual(halfCell(flakeSpacing))
  expect(flakeShare.least).toBeGreaterThan(0)
  expect(flakeShare.most).toBeLessThanOrEqual(1)
  expect(flakeRadius.sparse).toBeGreaterThan(0)
  expect(flakeRadius.sparse).toBeLessThanOrEqual(1)
})
test('the flakes too small to draw fade into about the share of the face they cover', () => {
  // A Monte Carlo count of the flakes’ volume per cell, as the shader strews, sizes and fills them, with the crowding spread evenly over its range.
  let filled = 0
  const samples = 200_000
  for (let index = 0; index < samples; index++) {
    // Additive recurrences of three irrationals, which fill the unit cube evenly and come out the same every run.
    const [crowding, chance, size] = [Math.SQRT2, Math.sqrt(3), Math.sqrt(5)].map(step => index * step % 1)
    if (chance > flakeShare.least + crowding * (flakeShare.most - flakeShare.least)) {
      continue
    }
    const radius = (flakeRadius.least + size ** 1.3 * flakeRadius.range) * (flakeRadius.sparse + crowding * (1 - flakeRadius.sparse))
    // On average, the petals push the edge out by a little under a fifth of their reach, and the flake is densest at its middle.
    const edge = radius * (1 + flakePetal * 0.4)
    filled += 4 / 3 * Math.PI * edge ** 3 * 0.7
  }
  const cover = filled / samples / flakeSpacing ** 3
  expect(flakeCover).toBeGreaterThan(cover * 0.5)
  expect(flakeCover).toBeLessThan(cover * 2)
})
test('a pyrite cube in lapis, turned any way, stays within the cells searched for it', () => {
  const largest = pyriteSize.least + pyriteSize.range
  const corner = Math.sqrt(3) * largest + largest * pyriteRounding
  expect(corner).toBeLessThan(halfCell(pyriteSpacing))
})
test('an ammonite in Rosso Verona, lying any way, stays within the cells searched for it', () => {
  const largest = ammoniteRadius.least + ammoniteRadius.range
  // Shells are drawn within 5% past their lens, which is never thicker than it is wide.
  expect(ammoniteThickness).toBeLessThanOrEqual(1)
  expect(largest * 1.05).toBeLessThan(halfCell(ammoniteSpacing))
})
