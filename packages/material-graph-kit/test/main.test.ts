import {expect, test} from 'bun:test'

import {float, int} from 'three/tsl'
import {Color, Vector4} from 'three/webgpu'

import {feature, materialList, materialProperty, visibleDetail} from '../src/main.ts'

type Readable = {getValueFromReference: (object: object | null) => unknown}
/** a reference as three builds and keys it */
type Built = {
  getCacheKey: (force: boolean) => number
  node: unknown
  updateReference: (state: {material: object}) => void
  updateValue: () => void
}
/** a uniform as three updates it for each object it draws */
type Drawn = {
  array: ReadonlyArray<unknown>
  update: (frame: {material: object | null}) => void
  updateType: string
  value: ArrayLike<number> | number
}
/** a material holding a wall with that many panels, numbered from 1 */
const paneled = (count: number) => ({wall: {panels: Array.from({length: count}, (_, i) => new Vector4(i + 1, 0, 0, 2))}})
test('a material property reads every material’s own value, and a neutral one for materials without it', () => {
  const node = materialProperty('tint', 'color') as unknown as Readable
  const tint = new Color(0xFF_00_00)
  expect(node.getValueFromReference({tint})).toBe(tint)
  expect(node.getValueFromReference({})).toEqual(new Color)
  expect(node.getValueFromReference(null)).toEqual(new Color)
})
test('a dotted material property reads a property of an object the material holds', () => {
  const node = materialProperty('wood.rings', 'vec4') as unknown as Readable
  const rings = new Vector4(120, 4, 0.27, 6)
  expect(node.getValueFromReference({wood: {rings}})).toBe(rings)
  expect(node.getValueFromReference({wood: {}})).toEqual(new Vector4)
  expect(node.getValueFromReference({})).toEqual(new Vector4)
})
test('building a graph leaves its key alone, so the second material finds the build of the first', () => {
  const node = materialProperty('tint', 'color') as unknown as Built
  const key = node.getCacheKey(true)
  const uniform = node.node
  // what three does with a reference in every build
  node.updateReference({material: {tint: new Color(0xFF_00_00)}})
  node.updateValue()
  expect(node.node).toBe(uniform)
  expect(node.getCacheKey(true)).toBe(key)
})
test('a material list reads every material’s own entries, however many it has', () => {
  const list = materialList('wall.panels', 'vec4', 3)
  const count = list.count as unknown as Drawn
  const {node: array} = list.element(int(0)) as unknown as {node: Drawn}
  // three makes the buffer’s values while it builds the shader.
  array.value = new Float32Array(3 * 4)
  const read = (material: object | null) => {
    for (const uniform of [array, count]) {
      expect(uniform.updateType).toBe('object')
      uniform.update({material})
    }
    return {
      count: count.value,
      values: [...array.value as Float32Array],
    }
  }
  // a new `Vector4`
  const blank = [0, 0, 0, 1]
  expect(read(paneled(3))).toEqual({
    count: 3,
    values: [1, 0, 0, 2, 2, 0, 0, 2, 3, 0, 0, 2],
  })
  // Nothing of the longer list drawn before is left.
  expect(read(paneled(1))).toEqual({
    count: 1,
    values: [1, 0, 0, 2, ...blank, ...blank],
  })
  expect(read(paneled(5)).count).toBe(3)
  for (const material of [{}, null]) {
    expect(read(material)).toEqual({
      count: 0,
      values: [...blank, ...blank, ...blank],
    })
  }
})
test('a feature and a detail fade are nodes', () => {
  expect(feature(float(1), () => float(2)).isNode).toBe(true)
  expect(visibleDetail(float(0.001), 0.01).isNode).toBe(true)
})
