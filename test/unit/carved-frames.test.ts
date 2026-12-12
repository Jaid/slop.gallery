import {expect, test} from 'bun:test'

import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import specimen from './helpers/frameSpecimen.ts'

const budgets = [graphicsProfiles.heavy.frameTriangles, graphicsProfiles.cinematic.frameTriangles]
test('Maw has the same teeth with the same hinges and kinds in a film as in the room', () => {
  const hinges = budgets.map(budget => {
    using work = specimen('maw', budget)
    const {geometry} = work
    const point = geometry.getAttribute('position')
    const uv = geometry.getAttribute('uv')
    const shape = geometry.getAttribute(frameShapeAttribute)
    const roots = new Set<string>
    const {start, count} = geometry.groups.find(group => group.materialIndex === 1)!
    for (let i = start; i < start + count; i++) {
      const kind = shape.getX(i) - ornamentMember
      const angle = -(kind % 4) * Math.PI / 2
      // Recover the root from the pre-motion coordinates exactly as the bite and the enamel shader do.
      const x = point.getX(i) - (uv.getX(i) * Math.cos(angle) - uv.getY(i) * Math.sin(angle))
      const y = point.getY(i) - (uv.getX(i) * Math.sin(angle) + uv.getY(i) * Math.cos(angle))
      roots.add(`${kind}:${Math.round(x * 1e4)}:${Math.round(y * 1e4)}`)
    }
    return roots
  })
  expect(hinges[0].size).toBeGreaterThan(4)
  expect(hinges[1]).toEqual(hinges[0])
})
