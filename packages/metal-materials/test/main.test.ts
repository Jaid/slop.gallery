import type {MetalFinish} from '../src/main.ts'

import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import {Color, DataTexture, Vector4} from 'three/webgpu'

import MetalMaterial, {createMetalGraph, finishes, materialProperty, metalGraph} from '../src/main.ts'

const presets = Object.values(finishes) as Array<MetalFinish>
test('every finish shares one graph and one program key', () => {
  const materials = presets.map(finish => new MetalMaterial(finish))
  const keys = new Set(materials.map(material => material.customProgramCacheKey()))
  expect(keys.size).toBe(1)
  for (const material of materials) {
    expect(material.graph).toBe(materials[0].graph)
    expect(material.colorNode).toBe(materials[0].colorNode)
    expect(material.type).toBe('MetalMaterial')
  }
})
test('a new finish only writes uniforms', () => {
  const material = new MetalMaterial(finishes.steel)
  const key = material.customProgramCacheKey()
  const {colorNode, normalNode} = material
  material.finish = finishes.antiqueBrass
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.colorNode).toBe(colorNode)
  expect(material.normalNode).toBe(normalNode)
  expect(material.name).toBe('Hammered antique brass')
  expect(material.finish).toBe(finishes.antiqueBrass)
  expect(material.metalRelief).toEqual(new Vector4(0, 95, 0.00035, 0.1))
  expect(material.metalPatina.x).toBe(0.2)
  expect(material.patinaColor.getHex()).toBe(0x3D_5C_4D)
  expect(material.metalColor.getHex()).toBe(0xBE_93_4C)
})
test('features a finish lacks are switched off', () => {
  const material = new MetalMaterial(finishes.brass)
  expect(material.metalPatina.x).toBe(0)
  expect(material.metalRelief.y).toBe(0)
  expect([material.metalGrain.x, material.metalGrain.y, material.metalGrain.z]).toEqual([0, 0, 0])
  expect(material.metalSurface.z).toBe(0)
  expect(material.envMapIntensity).toBe(0.45)
  const steel = new MetalMaterial(finishes.steel)
  expect(steel.envMapIntensity).toBe(0.5)
  expect(steel.metalSurface.y).toBe(1)
})
test('linear colors stay linear', () => {
  const material = new MetalMaterial(finishes.gold)
  expect(material.metalColor.toArray()).toEqual([1, 0.7, 0.26])
  expect(material.metalSurface.z).toBe(0.25)
})
test('a mask attribute gets a graph of its own, shared by every metal reading it', () => {
  const masked = new MetalMaterial(finishes.forgedSteel, {mask: 'steelMask'})
  const other = new MetalMaterial(finishes.steel, {mask: 'steelMask'})
  const plain = new MetalMaterial(finishes.forgedSteel)
  expect(masked.graph).toBe(other.graph)
  expect(masked.graph).not.toBe(plain.graph)
  expect(metalGraph('steelMask')).toBe(masked.graph)
  expect(masked.customProgramCacheKey()).toBe(other.customProgramCacheKey())
  expect(masked.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey())
})
test('the environment is borrowed', () => {
  const environment = new DataTexture
  let disposals = 0
  environment.addEventListener('dispose', () => disposals++)
  const material = new MetalMaterial(finishes.gold, {environment})
  expect(material.envMap).toBe(environment)
  material.dispose()
  expect(disposals).toBe(0)
})
test('a graph of its own masks the metal by any nodes, and the finish tells how it takes the mask', () => {
  const graph = createMetalGraph({
    grime: float(1),
    polish: float(0),
  })
  const material = new MetalMaterial({
    ...finishes.bronze,
    polish: 0.2,
    grime: {
      amount: 0.6,
      color: 0x40_5B_51,
      roughness: 0.8,
    },
  }, {graph})
  const other = new MetalMaterial(finishes.gold, {graph})
  expect(material.graph).toBe(graph)
  expect(material.colorNode).toBe(graph.reflectance)
  expect(material.customProgramCacheKey()).toBe(other.customProgramCacheKey())
  const plain = new MetalMaterial(finishes.bronze)
  expect(material.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey())
  expect(material.metalMasking).toEqual(new Vector4(0.2, 0.6, 0.8, 0))
  expect(material.grimeColor.getHex()).toBe(0x40_5B_51)
  // Without grime, the deposits are switched off, and polish takes its default.
  expect([other.metalMasking.x, other.metalMasking.y]).toEqual([0.14, 0])
})
test('a material property reads every material’s own value, and a neutral one for materials without it', () => {
  const node = materialProperty('tint', 'color') as unknown as {getValueFromReference: (object: object | null) => unknown}
  const tint = new Color(0xFF_00_00)
  expect(node.getValueFromReference({tint})).toBe(tint)
  expect(node.getValueFromReference({})).toEqual(new Color)
  expect(node.getValueFromReference(null)).toEqual(new Color)
})
