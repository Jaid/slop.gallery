import {expect, test} from 'bun:test'

import {DataTexture, MeshStandardNodeMaterial, MirroredRepeatWrapping, TextureNode} from 'three/webgpu'

import StudioTuningModule from '../../src/lib/worldTuning/StudioTuningModule.ts'
import {studioWalls} from '../../src/rooms/studio/finishes.ts'
import StudioSandbox from '../../src/worlds/sandbox/StudioSandbox.ts'
import {wallStudyIds} from '../fixtures/studioWallStudies.ts'

const studio = new StudioSandbox(0)
const face = studio.walls[0]
test('the Studio tuning accepts each new swatch and a fresh finish owns its material on every selection', async () => {
  const tuning = new StudioTuningModule
  for (const id of wallStudyIds) {
    expect(tuning.validate('walls', id)).toBe(id)
    const make = await studioWalls[id].load()
    const first = make()
    const next = make()
    const surface = first.surface(face) as MeshStandardNodeMaterial
    expect(surface).toBeInstanceOf(MeshStandardNodeMaterial)
    expect(surface.colorNode, id).not.toBeNull()
    expect(surface.roughnessNode, id).not.toBeNull()
    expect(surface.normalNode, id).not.toBeNull()
    expect(next.surface(face)).not.toBe(surface)
    const disposed: Array<string> = []
    surface.addEventListener('dispose', () => disposed.push('first'))
    next.surface(face).addEventListener('dispose', () => disposed.push('next'))
    const trim = first.trim(face)
    let trimDisposals = 0
    trim?.addEventListener('dispose', () => trimDisposals++)
    expect(Boolean(trim)).toBe(['fluted-oak', 'indigo-resist', 'starburst-marquetry'].includes(id))
    first.dispose()
    expect(trimDisposals).toBe(trim ? 1 : 0)
    expect(disposed).toEqual(['first'])
    next.dispose()
    expect(disposed).toEqual(['first', 'next'])
  }
})
test('the tin shades its relief from one mipmapped quarter die and releases it with the finish', async () => {
  const finish = (await studioWalls['pressed-tin'].load())()
  const dies = new Set<DataTexture>
  const material = finish.ceiling as MeshStandardNodeMaterial
  material.normalNode!.traverse(node => {
    if (node instanceof TextureNode && node.value instanceof DataTexture) {
      dies.add(node.value)
    }
  })
  expect(dies.size).toBe(1)
  const [die] = dies
  expect([die.wrapS, die.wrapT]).toEqual([MirroredRepeatWrapping, MirroredRepeatWrapping])
  expect(die.generateMipmaps).toBe(true)
  const {data, width, height} = die.image
  if (!(data instanceof Uint8Array)) {
    throw new TypeError('The die needs byte-encoded slopes and heights.')
  }
  expect(width).toBe(height)
  // The first texel lies on the raised central boss. Across the quadrant’s diagonal the die keeps its height and exchanges its two slope channels.
  expect(data[2]).toBeGreaterThan(data[(width * Math.floor(height / 2) + Math.floor(width / 2)) * 4 + 2])
  for (let y = 0; y < height; y += 11) {
    for (let x = 0; x < width; x += 9) {
      const a = (y * width + x) * 4
      const b = (x * width + y) * 4
      expect([data[a], data[a + 1], data[a + 2]]).toEqual([data[b + 1], data[b], data[b + 2]])
    }
  }
  let disposed = 0
  die.addEventListener('dispose', () => disposed++)
  finish.dispose()
  expect(disposed).toBe(1)
})
