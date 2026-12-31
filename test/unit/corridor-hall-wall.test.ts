import type {Node} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {TextureNode} from 'three/webgpu'

import CorridorHallWallMaterial from '../../src/lib/materials/CorridorHallWallMaterial.ts'

test('the hall’s walls only build their boards in quads that show some, as neither a clear coat nor a glow needs them elsewhere', () => {
  const wall = new CorridorHallWallMaterial
  expect(wall.clearcoatNode).toBeNull()
  expect(wall.clearcoatRoughnessNode).toBeNull()
  expect(wall.emissiveNode).toBeNull()
  // The normal and the roughness come out of the color, so they reach neither the boards nor the plaster’s texture by themselves.
  const seen = new Set<Node>
  const visit = (node: Node) => {
    if (!seen.has(node)) {
      seen.add(node)
      for (const child of node.getChildren()) {
        visit(child)
      }
    }
  }
  visit(wall.normalNode!)
  visit(wall.roughnessNode!)
  expect(seen.size).toBeLessThan(10)
  expect([...seen].some(node => node instanceof TextureNode)).toBe(false)
  wall.dispose()
})
