import type {Node, NodeMaterial} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {DataTexture, TextureNode} from 'three/webgpu'

import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import {wallStations} from '../../src/lib/materials/bastion/projection.ts'
import makers from '../../src/lib/materials/pixelFields/makers.ts'
import PuddledCastleStoneMaterial from '../../src/lib/materials/PuddledCastleStoneMaterial.ts'
import {studioWalls} from '../../src/rooms/studio/finishes.ts'
import gallery from '../../src/worlds/gallery/index.ts'

// The three arcs round the apse and the chords along its west shoulder are one continuous piece of masonry.
test('the courses and skirting continue along the Bastion’s inner curve without resetting on each mesh', () => {
  const stations = wallStations(gallery.walls)
  const walls = [0, 4, 5, 6, 7, 8, 9, 10, 11].map(index => gallery.wall(`bastion-curve_wall_${index}`)!)
  let end: number | undefined
  for (const {id, width, curveRadius} of walls) {
    const face = stations.get(`wall-${id}`)!
    const trim = stations.get(`trim-${id}`)!
    expect(face.x).toBe(curveRadius ?? 0)
    expect(trim.y).toBe(face.y)
    if (end !== undefined) {
      expect(face.y - width / 2).toBeCloseTo(end, 6)
    }
    end = face.y + width / 2
  }
})
// Many branches in a material graph can reference the same node. Visit each once.
function fields(material: NodeMaterial) {
  const textures = new Set<DataTexture>
  const seen = new Set<Node>
  const visit = (node: Node) => {
    if (seen.has(node)) {
      return
    }
    seen.add(node)
    if (node instanceof TextureNode && node.value instanceof DataTexture) {
      textures.add(node.value)
    }
    for (const child of node.getChildren()) {
      visit(child)
    }
  }
  visit(material.colorNode!)
  visit(material.normalNode!)
  return [...textures]
}
test('the dry work and the paving that holds water read one mineral field, which outlives both, and the Studio’s sample has none', async () => {
  const studio = await studioWalls.bastion.load()
  const materials = new ArchitectureMaterials
  const pavement = new PuddledCastleStoneMaterial({level: -6})
  const sample = studio()
  let released = false
  try {
    expect(fields(sample.ceiling as NodeMaterial)).toHaveLength(0)
    const [field, ...others] = fields(materials.castleStone)
    expect(others).toHaveLength(0)
    expect(fields(pavement)).toEqual([field])
    expect(field.generateMipmaps).toBe(true)
    field.addEventListener('dispose', () => {
      released = true
    })
  } finally {
    sample.dispose()
    materials.dispose()
    pavement.dispose()
  }
  expect(released).toBe(false)
})
test('every pixel field comes in the size its material asks for', () => {
  const sizes = {
    brushwork: 768 ** 2 * 4,
    faults: 4096 * 384 * 2,
    floatMarks: 512 ** 2 * 4,
    fractures: 512 ** 2 * 4,
    grain: 256 ** 2 * 4,
    limeAndLeaf: 512 ** 2 * 4,
    mica: 512 * 1024 * 2,
    mineral: 512 ** 2 * 4,
    mineralNoise: 256 ** 2 * 4,
    oakStock: 512 * 1024 * 4,
    oakWear: 512 ** 2 * 4,
    palmette: 256 ** 2 * 4,
    quarry: 256 ** 2 * 4,
    toolMarks: 256 ** 2 * 4,
    tooth: 512 ** 2 * 4,
    trowel: 640 ** 2 * 4,
    waterleaf: 672 * 880 * 4,
    burnishing: 512 ** 2 * 4,
  }
  for (const [name, size] of Object.entries(sizes)) {
    const pixels = makers[name as keyof typeof sizes]()
    expect(pixels).toHaveLength(size)
    const values = new Set(pixels)
    expect(values.size).toBeGreaterThan(50)
  }
})
