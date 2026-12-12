import {expect, test} from 'bun:test'

import CorridorHallWallMaterial from '../../src/lib/materials/CorridorHallWallMaterial.ts'
import LodgeWoodMaterial from '../../src/lib/materials/LodgeWoodMaterial.ts'

/** Every object reachable from `roots` through any of their properties, nodes and all. */
function reachable(...roots: Array<unknown>) {
  const seen = new Set<unknown>
  const visit = (value: unknown) => {
    if (!value || typeof value !== 'object' || seen.has(value)) {
      return
    }
    seen.add(value)
    for (const child of Object.values(value)) {
      visit(child)
    }
  }
  for (const root of roots) {
    visit(root)
  }
  return seen
}
const branches = (values: Set<unknown>) => [...values].filter(value => (value as {constructor?: {type?: string}}).constructor?.type === 'ConditionalNode')
test('the hall’s walls blend plaster and stain over the lining by masks, so no branch of their own builds the boards again', () => {
  const lining = new LodgeWoodMaterial
  const wall = new CorridorHallWallMaterial({
    dado: 1,
    floorY: 0,
    hall: [-10, 10],
  })
  // three writes a `select` on a per-pixel condition as branches, each building whatever it picks from, derivatives and all.
  const shared = new Set(branches(reachable(lining.colorNode, lining.normalNode, lining.roughnessNode)))
  const own = branches(reachable(wall.colorNode, wall.normalNode, wall.roughnessNode)).filter(branch => !shared.has(branch))
  expect(own.length).toBe(0)
  lining.dispose()
  wall.dispose()
})
