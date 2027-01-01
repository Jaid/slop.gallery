import {expect, test} from 'bun:test'

import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import CipollinoMaterial from '../../src/lib/materials/lobby/CipollinoMaterial.ts'
import {lobbyWalls} from '../../src/lib/materials/lobby/index.ts'
import {height, width} from '../../src/lib/materials/lobby/medusa.ts'
import {lobbyWallIds, readLobbyWall} from '../../src/lib/materials/lobby/wallParameter.ts'
import makers from '../../src/lib/materials/pixelFields/makers.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import gallery from '../../src/worlds/gallery/index.ts'
import fields from './helpers/fields.ts'

test('the Lobby wall override accepts precisely the five finishes, independently of the seed', () => {
  expect(Object.keys(lobbyWalls)).toEqual([...lobbyWallIds])
  expect(new Set(Object.values(lobbyWalls)).size).toBe(5)
  for (const id of lobbyWallIds) {
    const url = `http://localhost/?lobby_wall=${id}`
    expect(readLobbyWall(new URL(`${url}&seed=71`))).toBe(id)
    expect(readQueryOverrides(url)).toEqual({lobby_wall: id})
  }
  for (const value of ['', 'unknown', 'constructor', 'toString', '__proto__']) {
    const url = `http://localhost/?lobby_wall=${value}`
    expect(readLobbyWall(url)).toBe('')
    expect(readQueryOverrides(url)).toBeUndefined()
  }
  const materials = new ArchitectureMaterials
  try {
    expect(materials.lobbyWall).toBeInstanceOf(lobbyWalls.sieve)
  } finally {
    materials.dispose()
  }
})
const maps = {
  sieve: [],
  verdello: [],
  cosmati: ['mineral'],
  iris: ['iris', 'mineral'],
  pelagic: ['medusa', 'mineral'],
}
for (const id of lobbyWallIds) {
  test(`${id} is shared downstairs, leaving the balcony plaster and verde antico reveals intact`, () => {
    const materials = new ArchitectureMaterials(id)
    const disposed: Array<string> = []
    const track = (name: string) => () => disposed.push(name)
    // The entrance to the stairway may ask for the green stone even without the Lobby in reach.
    const stairs = gallery.wall('antechamber-west_south')!
    const trim = materials.lining(stairs, stairs.holes!.find(hole => hole.name === 'stairs')!, materials.trim(stairs)!)!.material
    const surface = materials.lobbyWall
    const textures = fields(surface)
    const borrowed = track('borrowed')
    try {
      trim.addEventListener('dispose', track('trim'))
      surface.addEventListener('dispose', track('wall'))
      for (const texture of textures) {
        texture.addEventListener('dispose', borrowed)
      }
      expect(trim).toBeInstanceOf(CipollinoMaterial)
      expect(trim).toBe(materials.lobbyTrim)
      expect(surface).not.toBe(trim)
      expect(surface).toBeInstanceOf(lobbyWalls[id])
      expect(surface.name.toLowerCase()).toBe(id)
      expect(textures.map(texture => texture.name).toSorted()).toEqual(maps[id])
      for (const wall of gallery.room('lobby').walls()) {
        expect(materials.surface(wall)).toBe(wall.id.startsWith('lobby-upper_') ? materials.picturePlaster : surface)
        expect(materials.trim(wall)).toBe(trim)
      }
      for (const node of [surface.colorNode, surface.normalNode, surface.roughnessNode, surface.metalnessNode, surface.mrtNode]) {
        expect(node).not.toBeNull()
      }
    } finally {
      materials.dispose()
      materials.dispose()
      for (const texture of textures) {
        texture.removeEventListener('dispose', borrowed)
      }
    }
    expect(disposed).toEqual(['trim', 'wall'])
  })
}
test('the four medusa masks end in empty water, so no streamer bleeds out along a clamped texture edge', () => {
  const pixels = makers.medusa()
  expect(pixels.byteLength).toBe(width * height * 4)
  const packed = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.byteLength / 4)
  let border = 0
  const maxima = [0, 0, 0, 0]
  for (const [i, value] of packed.entries()) {
    for (let channel = 0; channel < 4; channel++) {
      maxima[channel] = Math.max(maxima[channel], pixels[i * 4 + channel])
    }
    if (i < width || i >= packed.length - width || i % width === 0 || i % width === width - 1) {
      border |= value
    }
  }
  expect(border).toBe(0)
  for (const maximum of maxima) {
    expect(maximum).toBeGreaterThan(128)
  }
})
