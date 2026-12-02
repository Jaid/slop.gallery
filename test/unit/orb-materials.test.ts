import {expect, test} from 'bun:test'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import {orbCanvasMaterialIds} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import readCanvasMaterialParameters from '../../src/canvas_materials/lib/canvasMaterialParameters.ts'
import {orbRadius, orbs, promptOrbs} from '../../src/orbs/index.ts'

test('each prompt orb has a distinct sRGB glow', () => {
  const colors = promptOrbs.map(orb => orb.color)
  const unique = new Set(colors)
  expect(unique.size).toBe(colors.length)
  for (const color of colors) {
    expect(color).toBeInteger()
    expect(color).toBeWithin(0, 2 ** 24)
  }
})
test('each orb has a registered finish of its own, available to the canvas overrides too', () => {
  const ids = orbs.map(orb => orb.canvasMaterial)
  expect(ids.toSorted()).toEqual(orbCanvasMaterialIds.toSorted())
  const finishes = new Set(ids.map(id => canvasMaterials[id]))
  expect(finishes.size).toBe(orbs.length)
  for (const id of ids) {
    expect(readCanvasMaterialParameters(`?canvas_material=${id}&new_canvas_material=${id}`)).toEqual({
      canvas_material: id,
      new_canvas_material: id,
    })
  }
})
for (const orb of orbs) {
  test(`${orb.title} instances own their glass and write depth while transmitting light`, () => {
    const first = orb.createMaterial({radius: orbRadius})
    const second = orb.createMaterial({radius: orbRadius})
    try {
      expect(first).not.toBe(second)
      expect(first.emissiveNode).not.toBeNull()
      expect(first.emissionIsTransmission).toBe(true)
      expect(first.depthWrite).toBe(true)
      expect(first.opacity).toBe(1)
    } finally {
      first.dispose()
      second.dispose()
    }
  })
}
