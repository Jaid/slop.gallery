import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import {Color, Vector4} from 'three/webgpu'

import {feature, materialProperty, visibleDetail} from '../src/main.ts'

type Readable = {getValueFromReference: (object: object | null) => unknown}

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
test('a feature and a detail fade are nodes', () => {
  expect(feature(float(1), () => float(2)).isNode).toBe(true)
  expect(visibleDetail(float(0.001), 0.01).isNode).toBe(true)
})
