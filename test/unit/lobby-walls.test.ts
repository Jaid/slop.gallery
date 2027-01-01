import type {DataTexture, MeshStandardNodeMaterial, Node} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {TextureNode} from 'three/webgpu'

import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {vaultRibs} from '../../src/lib/gallery/lobbyVault.ts'
import {forgeWindow, salonWindow} from '../../src/lib/gallery/lobbyWindows.ts'
import CipollinoMaterial from '../../src/lib/materials/lobby/CipollinoMaterial.ts'
import gradientNoise from '../../src/lib/materials/lobby/gradientNoise.ts'
import gravel, {size as gravelSize, lifts} from '../../src/lib/materials/lobby/gravel.ts'
import {createLobbyWall, lobbyWalls} from '../../src/lib/materials/lobby/index.ts'
import {lobbyWallIds} from '../../src/lib/materials/lobby/lobbyWallIds.ts'
import {readLobbyWall} from '../../src/lib/materials/lobby/lobbyWallParameter.ts'
import {doorAxis, panelEdges, pilaster, pilasters, rondels, sunRadius, suns} from '../../src/lib/materials/lobby/rhythm.ts'
import {slotFrame} from '../../src/lib/placement/portraitSlots.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import slots from '../../src/rooms/lobby/slots.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

const parts = ['slabs', 'trim'] as const
/** the names of the textures a material reads */
function textureNames(material: MeshStandardNodeMaterial) {
  const names = new Map<string, DataTexture>
  const seen = new Set<Node>
  const visit = (node: Node) => {
    if (seen.has(node)) {
      return
    }
    seen.add(node)
    if (node instanceof TextureNode && node.value.name) {
      names.set(node.value.name, node.value as DataTexture)
    }
    for (const child of node.getChildren()) {
      visit(child)
    }
  }
  for (const node of [material.colorNode, material.roughnessNode, material.normalNode]) {
    visit(node!)
  }
  return names
}
describe('the finishes of the Lobby’s walls', () => {
  test('each id has a finish of its own for the walls and for their trim, in the order of the ids', () => {
    expect(Object.keys(lobbyWalls)).toEqual([...lobbyWallIds])
    const names = new Set<string>
    for (const id of lobbyWallIds) {
      for (const part of parts) {
        const material = createLobbyWall(part, id)
        try {
          expect(material).toBeInstanceOf(lobbyWalls[id])
          expect(material.colorNode).not.toBeNull()
          expect(material.roughnessNode).not.toBeNull()
          expect(material.normalNode).not.toBeNull()
          // Sharp screen-space reflections of the frames would crawl along the thin brass.
          expect(material.mrtNode).not.toBeNull()
          expect(material.name).toBeTruthy()
          names.add(material.name)
        } finally {
          material.dispose()
        }
      }
    }
    expect(names.size).toBe(lobbyWallIds.length)
  })
  test('each only asks for the fields it reads, and they outlive it', () => {
    const expected = {
      cipollino: [[], []],
      precut: [['fractures', 'mica', 'mineral'], ['fractures', 'mica', 'mineral']],
      onionskin: [['fractures', 'mica', 'mineral'], ['fractures', 'mica', 'mineral']],
      reeded: [['fractures', 'mica', 'mineral'], ['fractures', 'mica', 'mineral']],
      fanlight: [['mineral', 'trowel'], ['mineral', 'trowel']],
      tamped: [['gravel', 'mineral'], ['mineral', 'trowel']],
    } satisfies Record<typeof lobbyWallIds[number], [Array<string>, Array<string>]>
    for (const id of lobbyWallIds) {
      for (const [index, part] of parts.entries()) {
        const material = createLobbyWall(part, id)
        const fields = textureNames(material)
        let released = false
        for (const field of fields.values()) {
          field.addEventListener('dispose', () => {
            released = true
          })
        }
        material.dispose()
        expect(fields.keys().toArray().toSorted(), `${id} ${part}`).toEqual(expected[id][index])
        expect(released).toBe(false)
      }
    }
  })
  test('?lobby_wall picks any of them and ignores unknown ids', () => {
    for (const id of lobbyWallIds) {
      const url = `http://localhost/?lobby_wall=${id}`
      expect(readLobbyWall(url)).toBe(id)
      expect(readQueryOverrides(url)).toEqual(id === lobbyWallIds[0] ? undefined : {lobby_wall: id})
    }
    for (const value of ['', 'unknown', 'constructor', 'toString', 'Precut']) {
      const url = `http://localhost/?lobby_wall=${value}`
      expect(readLobbyWall(url)).toBe('cipollino')
      expect(readQueryOverrides(url)).toBeUndefined()
    }
    expect(readLobbyWall('http://localhost/')).toBe('cipollino')
  })
  test('the ground floor shares one finish and one trim, while the balcony keeps its plaster', () => {
    const materials = new ArchitectureMaterials
    try {
      const walls = slopGallery.room('lobby').walls()
      const ground = walls.filter(wall => !wall.id.startsWith('lobby-upper_'))
      expect(ground).toHaveLength(6)
      expect(materials.lobbyWall).toBeInstanceOf(CipollinoMaterial)
      for (const wall of walls) {
        expect(materials.surface(wall)).toBe(ground.includes(wall) ? materials.lobbyWall : materials.picturePlaster)
        expect(materials.trim(wall)).toBe(materials.lobbyTrim)
      }
      expect(materials.lobbyTrim).not.toBe(materials.lobbyWall)
    } finally {
      materials.dispose()
    }
  })
})
describe('the rhythm of the Lobby’s walls', () => {
  const middleZ = (lobby.northZ + lobby.southZ) / 2
  type Picture = {
    at: number
    half: number
    id: string
    wall: keyof typeof panelEdges
  }
  const pictures = Object.entries(slots).filter(([, {wallId}]) => !wallId.startsWith('upper_')).map(([id, {area, position, ratio, wallId}]): Picture => {
    const end = wallId === 'north' || wallId === 'south' ? wallId : undefined
    return {
      id,
      wall: end ?? 'long',
      at: end ? position[0] : position[2] + middleZ,
      half: slotFrame(ratio, area).width / 2,
    }
  })
  /** room for a frame’s molding */
  const molding = 0.12
  test('every picture hangs in the middle of a panel between pilasters', () => {
    expect(pictures).toHaveLength(8)
    for (const {at, half, id, wall} of pictures) {
      const edges = panelEdges[wall]
      const next = edges.findIndex(edge => edge > at)
      const [from, to] = [edges[next - 1], edges[next]]
      expect(Math.abs((from + to) / 2 - at), id).toBeLessThan(0.11)
      for (const pier of pilasters[wall]) {
        expect(Math.abs(pier - at), id).toBeGreaterThan(half + pilaster + molding)
      }
    }
  })
  test('no sun rises behind a picture, a doorway or a window', () => {
    for (const {at, half, id, wall} of pictures) {
      for (const sun of suns[wall]) {
        expect(Math.abs(sun - at), id).toBeGreaterThan(sunRadius + half + molding)
      }
    }
    for (const sun of suns.long) {
      expect(Math.abs(sun - doorAxis)).toBeGreaterThan(sunRadius + lobby.sideDoorWidth / 2)
      for (const {width, z} of [forgeWindow, salonWindow]) {
        expect(Math.abs(sun - z)).toBeGreaterThan(sunRadius + width / 2)
      }
    }
    for (const sun of suns.south) {
      expect(Math.abs(sun)).toBeGreaterThan(sunRadius + lobby.antechamberDoorWidth / 2)
    }
  })
  test('a rondel sits under every bracket of the balcony', () => {
    const brackets = vaultRibs().filter(rib => !rib.wallArch).map(({z}) => z + middleZ)
    expect(rondels.long).toHaveLength(brackets.length)
    for (const [index, bracket] of brackets.entries()) {
      expect(Math.abs(rondels.long[index] - bracket)).toBeLessThan(0.11)
    }
  })
})
describe('the fields of the Lobby’s walls', () => {
  test('gradient noise wraps around and averages zero', () => {
    const noise = gradientNoise(7)
    const sheet = noise(9, 4)
    let sum = 0
    for (let i = 0; i < 4096; i++) {
      const [u, v] = [i % 64 / 64, Math.floor(i / 64) / 64]
      expect(sheet(u + 1, v - 2)).toBeCloseTo(sheet(u, v), 9)
      sum += sheet(u, v)
    }
    expect(Math.abs(sum / 4096)).toBeLessThan(0.05)
    expect(sheet(1 - 1e-9, 0.3)).toBeCloseTo(sheet(0, 0.3), 5)
  })
  test('no pebble lies across two lifts of earth', () => {
    const pixels = gravel()
    const course = gravelSize / lifts
    for (let lift = 0; lift < lifts; lift++) {
      for (let x = 0; x < gravelSize; x++) {
        expect(pixels[(lift * course * gravelSize + x) * 4 + 3]).toBeLessThan(128)
      }
    }
  })
})
