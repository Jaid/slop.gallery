import {expect, test} from 'bun:test'

import ForgeMaterials from '../../src/lib/materials/forge/ForgeMaterials.ts'

test('the Forge’s oak floor runs one graph in both spaces, with independent mirror targets only in heavy graphics', () => {
  const heavy = new ForgeMaterials(true)
  const fast = new ForgeMaterials(false)
  try {
    const {floor, vestibuleFloor} = heavy
    expect(floor.colorNode).toBe(vestibuleFloor.colorNode)
    expect(floor.normalNode).toBe(vestibuleFloor.normalNode)
    expect(floor.reflectionTarget).not.toBeNull()
    expect(vestibuleFloor.reflectionTarget).not.toBeNull()
    expect(floor.reflectionTarget).not.toBe(vestibuleFloor.reflectionTarget)
    expect(fast.floor.name).toBe(floor.name)
    expect(fast.vestibuleFloor).toBe(fast.floor)
    expect(fast.floor.reflectionTarget).toBeNull()
  } finally {
    heavy.dispose()
    fast.dispose()
  }
})
