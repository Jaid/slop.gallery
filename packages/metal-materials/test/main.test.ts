import type {MetalFinish} from '../src/main.ts'

import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import {DataTexture, Vector4} from 'three/webgpu'

import MetalMaterial, {createMetalGraph, finishes, metalGraph} from '../src/main.ts'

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
  const finish = finishes.antiqueBrass
  material.finish = finish
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.colorNode).toBe(colorNode)
  expect(material.normalNode).toBe(normalNode)
  expect(material.name).toBe(finish.title)
  expect(material.finish).toBe(finish)
  expect(material.metalRelief).toEqual(new Vector4(0, finish.hammer.scale, finish.hammer.depth, finish.hammer.roughness))
  expect(material.metalPatina.x).toBe(finish.patina.coverage)
  expect(material.patinaColor.getHex()).toBe(finish.patina.color)
  expect(material.metalColor.getHex()).toBe(finish.color)
})
test('features a finish lacks are switched off', () => {
  const material = new MetalMaterial(finishes.brass)
  expect(material.metalPatina.x).toBe(0)
  expect(material.metalRelief.y).toBe(0)
  expect([material.metalGrain.x, material.metalGrain.y, material.metalGrain.z]).toEqual([0, 0, 0])
  expect(material.metalSurface.z).toBe(0)
  const steel = new MetalMaterial(finishes.steel)
  expect(steel.metalSurface.y).toBe(1)
})
test('linear colors stay linear', () => {
  const material = new MetalMaterial(finishes.gold)
  expect(material.metalColor.toArray()).toEqual([...finishes.gold.color])
  expect(material.metalSurface.z).toBe(finishes.gold.lacquer.amount)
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
test('the environment is borrowed and reflected as strongly as told, whatever the finish', () => {
  const environment = new DataTexture
  let disposals = 0
  environment.addEventListener('dispose', () => disposals++)
  const material = new MetalMaterial(finishes.gold, {
    environment,
    environmentIntensity: 0.4,
  })
  material.finish = finishes.steel
  expect(material.envMap).toBe(environment)
  expect(material.envMapIntensity).toBe(0.4)
  const mirror = new MetalMaterial(finishes.gold, {environment})
  expect(mirror.envMapIntensity).toBe(1)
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
