import {expect, test} from 'bun:test'

import {frameBack, frameTriangleBudget} from '#src/frames/base/PortraitFrame.ts'
import {frameIdOf, frames} from '#src/frames/index.ts'
import {frameShapeAttribute, ornamentMember} from '#src/frames/lib/frameGeometry.ts'
import {readFrame} from '#src/frames/lib/frameParameter.ts'
import gallery from '#src/worlds/gallery/index.ts'

const additions = [
  ['cloisonne', 'antechamber', 'kumiko'],
  ['ginkgo', 'lobby', 'barbizon'],
  ['kite', 'banquet', 'adam'],
] as const
for (const [id, room, favorite] of additions) {
  const frame = frames[id]
  test(`${id} can be selected by URL and drawn in the ${room} without changing the default frame`, () => {
    expect(readFrame(`https://example.com/?frame=${id}`)).toBe(id)
    expect(frameIdOf(frame)).toBe(id)
    const placed = gallery.room(room)
    expect(placed.frame(0, 'test-work')).toBe(favorite)
    const rolls = Array.from({length: 32}, (_, index) => placed.frame(index + 1, 'test-work'))
    expect(rolls).toContain(id)
  })
  test(`${id} fits its hanging collider, with the decoration clear of the opening`, () => {
    for (const budget of [frameTriangleBudget, frameTriangleBudget * 4]) {
      for (const [width, height] of [[1.31, 0.73], [0.62, 1.24], [4.47, 2.236]]) {
        const geometry = frame.createGeometry(width, height, budget)
        try {
          const {min, max} = geometry.boundingBox!
          expect(min.z).toBeCloseTo(frameBack, 6)
          expect(max.z).toBeCloseTo(frame.front, 6)
          expect(max.x - min.x).toBeCloseTo(width + frame.reach * 2, 6)
          expect(max.y - min.y).toBeCloseTo(height + frame.reach * 2, 6)
          const position = geometry.getAttribute('position')
          const shape = geometry.getAttribute(frameShapeAttribute)
          let innermost = Infinity
          for (let index = 0; index < position.count; index++) {
            if (shape.getX(index) >= ornamentMember && position.getZ(index) > frame.imageDepth) {
              innermost = Math.min(innermost, Math.max(Math.abs(position.getX(index)) - width / 2, Math.abs(position.getY(index)) - height / 2))
            }
          }
          expect(innermost).toBeGreaterThan(0)
          expect(Number.isFinite(innermost)).toBe(true)
        } finally {
          geometry.dispose()
        }
      }
    }
  })
}
const heels = (budget: number) => {
  const geometry = frames.ginkgo.createGeometry(2.8, 1.4, budget)
  try {
    const shape = geometry.getAttribute(frameShapeAttribute)
    const uv = geometry.getAttribute('uv')
    const position = geometry.getAttribute('position')
    const roots = new Set<string>
    for (let index = 0; index < position.count; index++) {
      if (shape.getX(index) === ornamentMember + 1 && uv.getX(index) === 0.5 && uv.getY(index) === 0) {
        roots.add([position.getX(index), position.getY(index), position.getZ(index)].map(value => value.toFixed(6)).join(','))
      }
    }
    return roots
  } finally {
    geometry.dispose()
  }
}
test('Ginkgo keeps the same leaf heels when cut finer', () => {
  const usual = heels(frameTriangleBudget)
  expect(usual.size).toBeGreaterThan(12) // three leaves per corner, plus the vine’s leaves
  expect(heels(frameTriangleBudget * 4)).toEqual(usual)
})
test('Kite’s adjoining rails share the raised fold and both its edges at every miter', () => {
  const halfWidth = 0.6875
  const halfHeight = 0.4375
  const geometry = frames.kite.createGeometry(halfWidth * 2, halfHeight * 2)
  try {
    const {front} = frames.kite
    const position = geometry.getAttribute('position')
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      const edges = [new Set<string>, new Set<string>]
      const crests = [false, false]
      for (let i = 0; i < position.count; i += 3) {
        const points = [i, i + 1, i + 2].map(index => {
          const x = position.getX(index) * sx - halfWidth
          const y = position.getY(index) * sy - halfHeight
          return {
            x,
            y,
            z: position.getZ(index),
          }
        })
        const seam = points.filter(({x, y}) => x > 0 && Math.abs(x - y) < 1e-6)
        const other = points.find(({x, y}) => Math.abs(x - y) >= 1e-6)
        if (seam.length !== 2 || !other) {
          continue
        }
        const side = other.x > other.y ? 0 : 1
        edges[side].add(seam.map(({x, z}) => `${x.toFixed(6)}:${z.toFixed(6)}`).toSorted().join('–'))
        crests[side] ||= seam.some(({z}) => Math.abs(z - front) < 1e-6)
      }
      expect(edges[0]).toEqual(edges[1])
      expect(crests).toEqual([true, true])
    }
  } finally {
    geometry.dispose()
  }
})
