import {describe, expect, test} from 'bun:test'

import {lerp} from 'math'
import {BufferAttribute, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape} from 'three/webgpu'

import {dropTriangles, samplesWithin, triangleCount} from '../../src/lib/geometry.ts'

/** how far a curve stands off the straight pieces between the places at most, measured finely */
const offBy = (curve: (at: number) => readonly [number, number, number], places: ReadonlyArray<number>) => {
  let most = 0
  for (const [piece, to] of places.slice(1).entries()) {
    const from = places[piece]
    const [start, end] = [curve(from), curve(to)]
    for (let step = 1; step < 64; step++) {
      const share = step / 64
      const point = curve(lerp(from, to, share))
      most = Math.max(most, Math.hypot(...point.map((value, axis) => value - start[axis] - (end[axis] - start[axis]) * share)))
    }
  }
  return most
}
/** a quarter of a circle of 1 m: a piece of it turning by an angle stands 1 − cos of half the angle off its middle */
const arc = (at: number) => [Math.cos(at * Math.PI / 2), Math.sin(at * Math.PI / 2), 0] as const
/** flat for its first half, then rising steeply */
const ramp = (at: number) => [at, Math.max(0, at - 0.5) ** 3 * 4, 0] as const
const line = (at: number) => [at, 0, 0] as const
const bowed = (at: number) => [at, Math.sin(at * Math.PI) * 0.2, 0] as const
/** a roof: two bowed slopes meeting in a ridge */
const roof = (at: number) => [at, Math.sin(Math.min(at, 1 - at) * Math.PI) * 0.3, 0] as const
const bowl = (at: number) => [at, at * at, 0] as const
describe('dropping triangles', () => {
  test('takes the corners of the dropped ones out of every attribute of a geometry without an index, and its groups with them', () => {
    const square = new Shape
    square.moveTo(0, 0).lineTo(1, 0).lineTo(1, 1).lineTo(0, 1).closePath()
    const slab = new ExtrudeGeometry(square, {
      depth: 0.2,
      bevelEnabled: false,
    })
    try {
      expect(slab.index).toBeNull()
      expect(triangleCount(slab)).toBe(12)
      expect(slab.groups).toHaveLength(2)
      // the lid at its start
      const open = dropTriangles(slab, (a, b, c) => Math.max(a.z, b.z, c.z) < 1e-9)
      expect(open).toBe(slab)
      expect(triangleCount(slab)).toBe(10)
      expect(slab.groups).toHaveLength(0)
      for (const name of ['position', 'normal', 'uv']) {
        expect(slab.getAttribute(name).count).toBe(30)
        expect(slab.getAttribute(name).array).toBeInstanceOf(Float32Array)
      }
      const depths = Array.from({length: 10}, (_, triangle) => Math.max(...[0, 1, 2].map(corner => slab.getAttribute('position').getZ(triangle * 3 + corner))))
      expect(Math.min(...depths)).toBeCloseTo(0.2, 6)
      // Every corner keeps what it carried: the other lid still faces along the slab.
      const normals = slab.getAttribute('normal')
      const lid = Array.from({length: 30}, (_, corner) => corner).filter(corner => Math.abs(normals.getZ(corner) - 1) < 1e-6)
      expect(lid).toHaveLength(6)
      expect(lid.every(corner => Math.abs(slab.getAttribute('position').getZ(corner) - 0.2) < 1e-6)).toBe(true)
    } finally {
      slab.dispose()
    }
  })
  test('takes them out of the index of a geometry that has one, with the points no triangle is left of, and leaves a geometry that loses none as it is', () => {
    const quad = new BufferGeometry
    quad.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3))
    quad.setAttribute('shade', new BufferAttribute(Uint8Array.of(0, 85, 170, 255), 1, true))
    quad.setIndex([0, 1, 2, 0, 2, 3])
    quad.addGroup(0, 6, 0)
    try {
      const index = quad.index
      dropTriangles(quad, () => false)
      expect(quad.index).toBe(index)
      expect(quad.groups).toHaveLength(1)
      // the one with a corner at the far end of x and none at the far end of y
      dropTriangles(quad, (a, b, c) => Math.max(a.y, b.y, c.y) < 1 || Math.min(a.x, b.x, c.x) > 0)
      expect([...quad.index!.array]).toEqual([0, 1, 2, 0, 2, 3])
      // the one with the corner at the near end of x and the far end of y, which is the first one’s corner too
      dropTriangles(quad, (a, b, c) => [a, b, c].some(({x, y}) => x === 1 && y === 0))
      expect([...quad.index!.array]).toEqual([0, 1, 2])
      expect(quad.groups).toHaveLength(0)
      // The points left are the first, the third and the fourth, with what they carry.
      expect([...quad.getAttribute('position').array]).toEqual([0, 0, 0, 1, 1, 0, 0, 1, 0])
      expect([...quad.getAttribute('shade').array]).toEqual([0, 170, 255])
      expect(quad.getAttribute('shade').normalized).toBe(true)
    } finally {
      quad.dispose()
    }
  })
})
describe('sampling curves within a tolerance', () => {
  test('takes a straight line in one piece and an arc in pieces as long, as few as keep within it', () => {
    expect(samplesWithin([at => [at, 2 * at, -at]], 1e-6)).toEqual([0, 1])
    for (const tolerance of [0.01, 0.001, 0.0001]) {
      const places = samplesWithin([arc], tolerance)
      const fewest = Math.ceil(Math.PI / 2 / (2 * Math.acos(1 - tolerance)))
      expect(places[0]).toBe(0)
      expect(places.at(-1)).toBe(1)
      // The chords standing in for the curve take a little of its tolerance, which may cost a piece.
      expect(places.length - 1).toBeGreaterThanOrEqual(fewest)
      expect(places.length - 1).toBeLessThanOrEqual(fewest + 1)
      expect(offBy(arc, places)).toBeLessThanOrEqual(tolerance)
      const lengths = places.slice(1).map((place, piece) => place - places[piece])
      // about as long as each other, none left far shorter at the end
      expect(Math.max(...lengths) / Math.min(...lengths)).toBeLessThan(1.25)
    }
  })
  test('spends its places where a curve bends', () => {
    const places = samplesWithin([ramp], 0.0005)
    expect(offBy(ramp, places)).toBeLessThanOrEqual(0.0005)
    expect(places.filter(place => place > 0.5).length).toBeGreaterThan(places.filter(place => place <= 0.5).length * 2)
  })
  test('shares the places among all of its curves, the most bent of which sets them', () => {
    const alone = samplesWithin([bowed], 0.001)
    expect(samplesWithin([line, bowed], 0.001)).toEqual(alone)
    expect(samplesWithin([bowed, line], 0.001)).toEqual(alone)
    expect(alone.length).toBeGreaterThan(4)
  })
  test('cuts at every break, into as many pieces on either side of the middle of a mirrored curve', () => {
    const places = samplesWithin([roof], 0.001, {breaks: [0.5]})
    expect(places).toContain(0.5)
    expect(offBy(roof, places)).toBeLessThanOrEqual(0.001)
    expect(places.filter(place => place < 0.5)).toHaveLength(places.filter(place => place > 0.5).length)
    // Breaks need no order, and one given twice counts once.
    expect(samplesWithin([roof], 0.001, {breaks: [0.5, 0.25, 0.5]})).toEqual(samplesWithin([roof], 0.001, {breaks: [0.25, 0.5]}))
  })
  test('runs between any two ends, backward too', () => {
    const forward = samplesWithin([bowl], 0.002, {
      from: -1,
      to: 2,
      breaks: [0],
    })
    expect(forward[0]).toBe(-1)
    expect(forward.at(-1)).toBe(2)
    expect(forward).toContain(0)
    expect(forward).toEqual(forward.toSorted((a, b) => a - b))
    expect(offBy(bowl, forward)).toBeLessThanOrEqual(0.002)
    const backward = samplesWithin([bowl], 0.002, {
      from: 2,
      to: -1,
      breaks: [0],
    })
    expect(backward[0]).toBe(2)
    expect(backward.at(-1)).toBe(-1)
    expect(backward).toEqual(backward.toSorted((a, b) => b - a))
    expect(backward).toHaveLength(forward.length)
    expect(offBy(bowl, backward)).toBeLessThanOrEqual(0.002)
  })
  test('needs a curve, a positive tolerance and its breaks between its ends', () => {
    expect(() => samplesWithin([], 0.001)).toThrow(RangeError)
    expect(() => samplesWithin([line], 0)).toThrow(RangeError)
    expect(() => samplesWithin([line], 0.001, {breaks: [1]})).toThrow(RangeError)
    expect(() => samplesWithin([line], 0.001, {
      from: 2,
      to: 3,
      breaks: [0.5],
    })).toThrow(RangeError)
    expect(() => samplesWithin([line], 0.001, {from: 1})).toThrow(RangeError)
  })
})
