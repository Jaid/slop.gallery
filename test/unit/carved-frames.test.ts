import type {BufferGeometry} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {frameBack} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {triangles} from '../../src/frames/lib/ornaments.ts'
import {anatomy} from '../../src/frames/ossuary/skull.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import specimen, {halfHeight, halfWidth} from './helpers/frameSpecimen.ts'

const budgets = [graphicsProfiles.heavy.frameTriangles, graphicsProfiles.cinematic.frameTriangles]
for (const budget of budgets) {
  test(`Barbizon’s shield and paired volutes stand off the gold ground, with the ground visible inside each curl (${budget})`, () => {
    using work = specimen('barbizon', budget)
    const piece = (x: number, y: number) => {
      const hit = work.cast(x, y)[0]
      return work.geometry.getAttribute(frameShapeAttribute).getX(hit.face!.a)
    }
    const y = halfHeight + 0.095
    expect(piece(0, y)).toBeGreaterThanOrEqual(ornamentMember)
    for (const sign of [-1, 1]) {
      expect(piece(sign * 0.078, y - 0.021)).toBeGreaterThanOrEqual(ornamentMember)
      expect(piece(sign * 0.068, y - 0.024)).toBeLessThan(ornamentMember)
    }
    const [shield, bed] = work.cast(halfWidth + 0.0881, halfHeight + 0.088)
    expect(shield.point.z - bed.point.z).toBeGreaterThan(0.01)
  })
  test(`the knife enters the Tramp frame from both the riser and the ledge, right up to a solid miter (${budget})`, () => {
    using work = specimen('tramp', budget)
    const outer = halfHeight + frames.tramp.reach
    const along = Array.from({length: 50}, (_, i) => -0.1 + (0.3 + i) * 0.004)
    const ledge = along.map(x => work.cast(x, outer - 0.001)[0].point.z)
    // A bump map on a flat ledge would give the same depth everywhere.
    expect(Math.max(...ledge) - Math.min(...ledge)).toBeGreaterThan(0.003)
    const corner = work.cast(halfWidth + frames.tramp.reach - 0.0001, outer - 0.0002)[0]
    expect(corner.point.z).toBeCloseTo(Math.max(...ledge), 3)
  })
  test(`the brow and bridge of an Ossuary skull stand clear of its sockets and nose, its bite recessed between the jaws (${budget})`, () => {
    using work = specimen('ossuary', budget)
    const face = (x: number, y: number) => work.cast(halfWidth + 0.054 + 0.094 * x, halfHeight + 0.054 + 0.094 * y)[0].point.z
    const {orbit, nose} = anatomy
    expect(face(orbit.x, orbit.y + 1.25 * orbit.halfHeight) - face(orbit.x, orbit.y)).toBeGreaterThan(0.012)
    expect(face(nose.bottom * 1.2, nose.y) - face(0, nose.y)).toBeGreaterThan(0.008)
    expect(Math.min(face(0.003, -0.198), face(0.003, -0.24)) - face(0.003, -0.22)).toBeGreaterThan(0.012)
  })
  test(`the Séance globes end exactly on the lips of their bronze cups (${budget})`, () => {
    using work = specimen('seance', budget)
    const seam = boundary(work.geometry, 2)
    expect(seam.size).toBeGreaterThan(0)
    const stand = boundary(work.geometry, 3)
    for (const edge of seam) {
      expect(stand.has(edge.split('/').toReversed().join('/'))).toBe(true)
    }
  })
}
/** Cancel opposite directed edges. What’s left on the glass should have its mate on the bronze, all the way around every scallop, with no glass cap inside the cup. */
function boundary(geometry: BufferGeometry, material: number) {
  const {start, count} = geometry.groups.find(group => group.materialIndex === material)!
  const point = geometry.getAttribute('position')
  const key = (i: number) => [point.getX(i), point.getY(i), point.getZ(i)].map(value => Math.round(value * 1e5)).join(':')
  const edges = new Set<string>
  for (let i = start; i < start + count; i += 3) {
    const a = key(i)
    const b = key(i + 1)
    const c = key(i + 2)
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      if (!edges.delete(`${to}/${from}`)) {
        edges.add(`${from}/${to}`)
      }
    }
  }
  return edges
}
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
test('finer carvings keep their loose-work envelope, including on miniature and oversized custom works', () => {
  for (const id of ['barbizon', 'maw', 'ossuary', 'seance', 'tramp'] as const) {
    const frame = frames[id]
    for (const [width, height] of [[0.18, 0.11], [8, 0.3], [0.3, 8]]) {
      const counts = budgets.map(budget => {
        using work = specimen(id, budget, width, height)
        const {min, max} = work.geometry.boundingBox!
        expect(min.z).toBeCloseTo(frameBack, 6)
        expect(max.z).toBeLessThanOrEqual(frame.front + 1e-6)
        expect(Math.max(max.x, -min.x)).toBeLessThanOrEqual(width / 2 + frame.reach + 1e-6)
        expect(Math.max(max.y, -min.y)).toBeLessThanOrEqual(height / 2 + frame.reach + 1e-6)
        const count = triangles(work.geometry)
        expect(count).toBeLessThanOrEqual(budget)
        return count
      })
      if (id === 'tramp') {
        expect(counts[1]).toBe(counts[0]) // no benefit in subdividing a planar knife cut
      } else if (Math.max(width, height) >= 1) {
        expect(counts[1]).toBeGreaterThan(counts[0])
      }
    }
  }
})
