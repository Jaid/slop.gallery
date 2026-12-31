import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import {Color, Vector4} from 'three/webgpu'

import {feature, materialProperty, visibleDetail} from '../src/main.ts'

type Readable = {getValueFromReference: (object: object | null) => unknown}
/** a reference as three builds and keys it */
type Built = {
  getCacheKey: (force: boolean) => number
  node: unknown
  updateReference: (state: {material: object}) => void
  updateValue: () => void
}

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
test('a feature and a detail fade are nodes', () => {
  expect(feature(float(1), () => float(2)).isNode).toBe(true)
  expect(visibleDetail(float(0.001), 0.01).isNode).toBe(true)
})
