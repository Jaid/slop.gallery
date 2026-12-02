import {afterAll, describe, expect, test} from 'bun:test'

import {acceleratedRaycast, MeshBVH} from 'three-mesh-bvh'
import {BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {wallTop} from '../../src/lib/gallery/architecture.ts'
import ArcSlabGeometry from '../../src/lib/gallery/ArcSlabGeometry.ts'
import {getLightingTuning, lightingPresets} from '../../src/lib/gallery/lighting.ts'
import lobbyBalcony from '../../src/lib/gallery/lobbyBalcony.ts'
import LobbyChandelierGeometry, {lobbyChandelier, lobbyChandelierBottom} from '../../src/lib/gallery/LobbyChandelierGeometry.ts'
import lobbyVault, {glazingStart, lobbyChandeliers, vaultAttic, vaultBays, vaultHeight, vaultRibs} from '../../src/lib/gallery/lobbyVault.ts'
import LobbyVaultGeometry, {lobbyVaultCollision, roseCenterY} from '../../src/lib/gallery/LobbyVaultGeometry.ts'
import {middaySun, sunClearance, sunDirectionFromAngles, sunGeometry, sunlitPoints} from '../../src/lib/gallery/sun.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import proceduralSky from '../../src/lib/materials/ProceduralSky.ts'
import {placementIssue} from '../../src/lib/placement/wallGeometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import walls, {galleryPlacement, insideGallery, roomAt, roomClearHeight, rooms} from './fixtures/gallery.ts'
import {expectClosedAndOutward} from './fixtures/geometry.ts'

const room = rooms.find(candidate => candidate.id === 'lobby')!
const halfWidth = room.size[0] / 2
const halfDepth = room.size[1] / 2
const geometry = new LobbyVaultGeometry
const chandelier = new LobbyChandelierGeometry(lobbyChandeliers.anchorY - lobbyChandeliers.y)
const material = new MeshBasicMaterial({side: DoubleSide})
afterAll(() => {
  geometry.dispose()
  chandelier.dispose()
  material.dispose()
})
describe('the Lobby’s barrel vault', () => {
  test('springs from the wall faces on top of the walls and rises to more than twice their height', () => {
    expect(lobbyVault.radius).toBeCloseTo(halfWidth - 0.105, 9)
    expect(lobbyVault.springY).toBe(wallTop)
    expect(lobbyVault.crownY).toBeGreaterThan(2 * wallTop)
    expect(vaultHeight(0)).toBeCloseTo(lobbyVault.crownY, 9)
    expect(vaultHeight(lobbyVault.radius)).toBeCloseTo(lobbyVault.springY, 9)
    expect(roomClearHeight(room)).toBeGreaterThan(lobbyVault.crownY)
    // The space under the vault still counts as the Lobby, so room culling keeps the chandeliers and the vault drawn.
    expect(roomAt([0, lobbyVault.crownY - 1, room.center[1]])).toBe('lobby')
    expect(insideGallery([0, lobbyVault.crownY - 1, room.center[1]])).toBe(true)
    // The Antechamber’s dome, the lanterns and the Forge’s sawtooth roof rise above the walls. The other rooms keep their flat ceilings.
    expect(rooms.filter(other => !['antechamber', 'forge', 'lobby', 'salon', 'vesper'].includes(other.id)).every(other => Math.abs(roomClearHeight(other) - other.height) < 1e-9)).toBe(true)
  })
  test('ribs stand on the 4 m grid of the floor tiles, with wall arches against both end walls', () => {
    const ribs = vaultRibs()
    expect(ribs[0].wallArch).toBe(true)
    expect(ribs.at(-1)!.wallArch).toBe(true)
    const inner = ribs.filter(rib => !rib.wallArch)
    expect(inner.map(rib => rib.z)).toEqual([-16, -12, -8, -4, 0, 4, 8, 12, 16])
    expect(ribs[0].z - lobbyVault.rib.width / 2).toBeCloseTo(-lobbyVault.halfLength, 9)
    expect(ribs.at(-1)!.z + lobbyVault.rib.width / 2).toBeCloseTo(lobbyVault.halfLength, 9)
    for (const [north, south] of vaultBays()) {
      expect(south - north).toBeGreaterThan(lobbyVault.rib.width)
    }
    expect(vaultBays()).toHaveLength(ribs.length - 1)
  })
  test('below the glazing, flat attic walls rise in the planes of the walls under them, up to a level soffit that meets the curb rib, and take small works', () => {
    const {radius, rib, springY} = lobbyVault
    expect(glazingStart).toBeGreaterThan(Math.PI / 8)
    expect(glazingStart).toBeLessThan(Math.PI / 2)
    // The soffit reaches in to the lower edge of the curb’s soffit, so the rib’s face carries straight on from it.
    expect(Math.hypot(vaultAttic.soffitX, vaultAttic.soffitY - springY)).toBeCloseTo(radius - rib.depth, 9)
    expect(Math.atan2(vaultAttic.soffitY - springY, vaultAttic.soffitX)).toBeCloseTo(glazingStart - rib.width / 2 / radius, 9)
    expect(vaultAttic.soffitY).toBeGreaterThan(lobbyBalcony.floorY + 3)
    const attics = walls.filter(wall => wall.id.startsWith('lobby-attic_'))
    expect(attics.map(wall => wall.id).toSorted()).toEqual(['lobby-attic_east', 'lobby-attic_west'])
    for (const wall of attics) {
      // flat, vertical, along the whole room in the plane of the wall below, its cornice tucked under the soffit
      expect(wall.curveRadius).toBeUndefined()
      expect(wall.slope).toBeUndefined()
      expect(Math.abs(wall.center[0])).toBe(halfWidth)
      expect(wall.width).toBe(room.size[1])
      expect(wall.center[1] + wall.height + 0.3).toBeCloseTo(vaultAttic.soffitY, 9)
      expect(wall.center[1]).toBe(wall.id === 'lobby-attic_west' ? lobbyBalcony.floorY : lobbyVault.springY)
    }
    // A small work hangs in the middle of every bay on both, with its placard, every one a valid spot with all the others hung.
    const slots = slopGallery.portraitSlots().filter(slot => slot.wallId.startsWith('lobby-attic_'))
    expect(slots).toHaveLength(vaultBays().length * 2)
    const occupied = slopGallery.portraitSlots().map(slot => ({
      id: slot.id,
      title: '',
      creator: '',
      description: '',
      source: '',
      position: slot.position,
      rotation: slot.rotation,
      width: slot.width,
      height: slot.height,
      hung: true,
      wallId: slot.wallId,
    }))
    for (const slot of slots) {
      expect(slot.width * slot.height * 10_000).toBeCloseTo(7500, -2)
      expect(slot.priority).toBeLessThan(0)
      const wall = galleryPlacement.wall(slot.wallId)!
      expect(placementIssue(wall, slot.position, slot.width, slot.height, occupied, {ignoreId: slot.id})).toBe('')
      expect(slopGallery.portraitArea(slot.wallId, 'lobby')).toBe(7500)
    }
    // No gilt ornament stands out of the attics any more: all of it lies on the ribs, from their soffits inward.
    for (let i = 0; i < geometry.gold.getAttribute('position').count; i++) {
      const position = geometry.gold.getAttribute('position')
      const x = position.getX(i)
      const y = position.getY(i)
      if (Math.abs(position.getZ(i)) < lobbyVault.halfLength - 0.1) {
        expect(Math.hypot(x, y - springY)).toBeLessThanOrEqual(radius - rib.depth + 0.011)
      }
    }
  })
  test('stays within the Lobby’s footprint and above its walls', () => {
    for (const part of [geometry.clad, geometry.stone, geometry.gold, geometry.bars, geometry.glass, geometry.roseGlass]) {
      const box = part.boundingBox!
      expect(box.min.x).toBeGreaterThanOrEqual(-halfWidth - lobbyVault.shell - 0.25)
      expect(box.max.x).toBeLessThanOrEqual(halfWidth + lobbyVault.shell + 0.25)
      // The lunettes sit on top of the end walls, whose outer faces are half a wall behind the room’s edge.
      expect(box.min.z).toBeGreaterThanOrEqual(-halfDepth - 0.35)
      expect(box.max.z).toBeLessThanOrEqual(halfDepth + 0.35)
      expect(box.min.y).toBeGreaterThanOrEqual(lobbyVault.springY - 1e-6)
      expect(box.max.y).toBeLessThanOrEqual(lobbyVault.crownY + lobbyVault.recess + lobbyVault.shell + 1e-6)
    }
  })
  test('glass of the crown band spans every bay between the ribs', () => {
    const box = geometry.glass.boundingBox!
    expect(box.min.y).toBeCloseTo(lobbyVault.springY + (lobbyVault.radius + lobbyVault.recess) * Math.sin(glazingStart), 2)
    expect(box.max.x).toBeCloseTo((lobbyVault.radius + lobbyVault.recess) * Math.cos(glazingStart), 2)
    expect(roseCenterY + lobbyVault.rose.radius).toBeLessThan(vaultHeight(lobbyVault.rose.radius))
    expect(roseCenterY - lobbyVault.rose.radius).toBeGreaterThan(lobbyVault.springY)
  })
  test('keeps a reasonable triangle budget', () => {
    const total = [geometry.clad, geometry.stone, geometry.gold, geometry.bars, geometry.glass, geometry.roseGlass].reduce((sum, part) => sum + triangleCount(part), 0)
    expect(total).toBeLessThan(150_000)
  })
  test('lets the sun in through the glazed crown and nowhere else', () => {
    const meshes = [geometry.clad, geometry.stone, geometry.gold, geometry.bars, geometry.roseGlass].map(part => new Mesh(part, material))
    const glass = new Mesh(geometry.glass, material)
    for (const mesh of [...meshes, glass]) {
      mesh.geometry.boundsTree = new MeshBVH(mesh.geometry)
      mesh.raycast = acceleratedRaycast
      mesh.updateMatrixWorld()
    }
    const direction = new Vector3(...middaySun)
    let lit = 0
    let total = 0
    for (let x = -7; x <= 7; x += 1) {
      for (let z = -18; z <= 18; z += 1) {
        const origin = new Vector3(x, 0.1, z)
        // Rays that leave through the walls and the attics over them, below their soffits, are the walls’ business.
        const soffit = origin.clone().addScaledVector(direction, (vaultAttic.soffitY - origin.y) / direction.y)
        if (Math.abs(soffit.x) > lobbyVault.radius || Math.abs(soffit.z) > lobbyVault.halfLength) {
          continue
        }
        const raycaster = new Raycaster(origin, direction)
        raycaster.firstHitOnly = true
        const blocked = raycaster.intersectObjects(meshes, false).at(0)
        const pane = raycaster.intersectObject(glass, false).at(0)
        total++
        // Light that misses the glass meets the shell of the vault; nothing reaches the floor through a gap.
        expect(blocked ?? pane).toBeDefined()
        if (pane && (!blocked || blocked.distance > pane.distance)) {
          lit++
        }
      }
    }
    // A broad band of sunlight falls on the floor, but bars, ribs and the solid flanks keep most of it in the shade.
    expect(lit / total).toBeGreaterThan(0.15)
    expect(lit / total).toBeLessThan(0.75)
  })
  test('arc slabs are closed, outward-wound solids, from thin shells to narrow ribs and full rings', () => {
    for (const options of [
      {
        radii: [7.9, 8.4],
        angles: [0, Math.PI],
        z: [-0.3, 0.3],
      },
      {
        radii: [0, 2],
        angles: [0, Math.PI * 2],
        z: [0, 0.02],
        segments: 24,
      },
      {
        radii: [1, 1.2],
        angles: [0.2, 0.3],
        z: [0, 4],
        segments: 1,
      },
    ] as const) {
      const slab = new ArcSlabGeometry(options)
      expectClosedAndOutward(slab)
      slab.dispose()
    }
    expect(() => new ArcSlabGeometry({
      radii: [2, 1],
      angles: [0, 1],
      z: [0, 1],
    })).toThrow(RangeError)
  })
  test('a smooth collision shell lines the vault above the attics, closed by their soffits and both lunettes, the south one open where the doorway onto the balcony passes through', () => {
    const [vertices, indices] = lobbyVaultCollision()
    expect(indices.length % 3).toBe(0)
    expect(indices.length).toBeGreaterThan(0)
    for (let i = 0; i < vertices.length; i += 3) {
      // nothing of it hangs into the room below the soffits
      expect(vertices[i + 1]).toBeGreaterThanOrEqual(lobbyVault.springY - 1e-4)
      if (vertices[i + 1] < vaultAttic.soffitY - 1e-4) {
        expect(Math.abs(Math.abs(vertices[i + 2]) - lobbyVault.halfLength)).toBeLessThan(lobbyVault.rose.lunetteThickness + 1e-4)
      }
    }
    const shell = new BufferGeometry
    shell.setAttribute('position', new BufferAttribute(vertices, 3))
    shell.setIndex(new BufferAttribute(indices, 1))
    const mesh = new Mesh(shell, material)
    const hit = (origin: Vector3, direction: Vector3) => {
      const raycaster = new Raycaster(origin, direction)
      return raycaster.intersectObject(mesh, false).at(0)
    }
    // thrown up anywhere over the floor, a thing meets the vault or a soffit
    for (const x of [-7.5, -5, 0, 5, 7.5]) {
      expect(hit(new Vector3(x, 6, 0), new Vector3(0, 1, 0))).toBeDefined()
    }
    // and thrown at either lunette, it meets it, but passes through the doorway onto the balcony
    // over the rose window in the north one
    expect(hit(new Vector3(0, 12.5, 0), new Vector3(0, 0, -1))).toBeDefined()
    expect(hit(new Vector3(0, 12.5, 0), new Vector3(0, 0, 1))).toBeDefined()
    const doorway = new Vector3(lobbyBalcony.door.x, lobbyBalcony.floorY + 1.2, room.center[1] - lobbyVault.halfLength + 2)
    doorway.z -= room.center[1]
    expect(hit(doorway, new Vector3(0, 0, 1))).toBeUndefined()
    expect(hit(new Vector3(lobbyBalcony.door.x, lobbyBalcony.floorY + 1.2 + lobbyBalcony.door.height, doorway.z), new Vector3(0, 0, 1))).toBeDefined()
    shell.dispose()
  })
})
describe('the Lobby’s chandeliers', () => {
  test('hang from the spine, high above the visitors and clear of each other and the end walls', () => {
    const reachOut = Math.max(...lobbyChandelier.tiers.map(tier => tier.radius)) + 0.2
    for (const z of lobbyChandeliers.offsets) {
      expect(Math.abs(z)).toBeLessThan(lobbyVault.halfLength - reachOut)
    }
    expect(lobbyChandeliers.anchorY).toBeCloseTo(lobbyVault.crownY - lobbyVault.rib.depth, 9)
    expect(lobbyChandeliers.y + lobbyChandelierBottom).toBeGreaterThan(7)
    const reach = Math.max(...lobbyChandelier.tiers.map(tier => tier.radius))
    const offsets = lobbyChandeliers.offsets
    for (let i = 1; i < offsets.length; i++) {
      expect(offsets[i] - offsets[i - 1]).toBeGreaterThan(reach * 2 + 2)
    }
    // The boss meets the spine’s soffit.
    expect(chandelier.gilt.boundingBox!.max.y).toBeCloseTo(lobbyChandeliers.anchorY - lobbyChandeliers.y, 6)
    expect(chandelier.gilt.boundingBox!.min.y).toBeCloseTo(lobbyChandelierBottom, 6)
  })
})
describe('the sun and the sky', () => {
  test('the Noon preset shines the midday sun, and the world tuning starts from its own angles and intensities', () => {
    const noon = lightingPresets.noon
    const tuning = getLightingTuning(noon)
    expect(noon.sun.direction).toEqual(middaySun)
    expect(tuning.hemisphereIntensity).toBe(noon.hemisphere.intensity)
    expect(tuning.sunIntensity).toBe(noon.sun.intensity)
    const direction = sunDirectionFromAngles(tuning.sunAzimuth, tuning.sunElevation)
    for (const [axis, value] of direction.entries()) {
      expect(value).toBeCloseTo(middaySun[axis], 9)
    }
  })
  test('the shadow map covers every sunlit room, and the vault stays in front of its near plane', () => {
    const points = sunlitPoints(slopGallery.rooms)
    const sun = sunGeometry(middaySun, points)
    const direction = new Vector3(...sun.direction)
    expect(direction.length()).toBeCloseTo(1, 9)
    expect(direction.y).toBeCloseTo(Math.sin(51 * Math.PI / 180), 9)
    const position = new Vector3(...sun.position)
    const forward = direction.clone().negate()
    const worldUp = new Vector3(0, 1, 0)
    const right = worldUp.cross(direction).normalize()
    const up = direction.clone().cross(right)
    for (const corner of points) {
      const offset = new Vector3(...corner)
      offset.sub(position)
      expect(offset.dot(right)).toBeGreaterThan(sun.shadow.left)
      expect(offset.dot(right)).toBeLessThan(sun.shadow.right)
      expect(offset.dot(up)).toBeGreaterThan(sun.shadow.bottom)
      expect(offset.dot(up)).toBeLessThan(sun.shadow.top)
      expect(offset.dot(forward)).toBeGreaterThan(sun.shadow.near)
      expect(offset.dot(forward)).toBeLessThan(sun.shadow.far)
    }
    expect(sunClearance(sun.direction)).toBeGreaterThan(sun.shadow.near)
    expect(points.some(([x, y, z]) => Math.abs(x) < 9 && y > lobbyVault.crownY && Math.abs(z - room.center[1]) < 21)).toBe(true)
  })
  test('the sky validates its options', () => {
    expect(() => proceduralSky({sunDirection: middaySun})).not.toThrow()
    expect(() => proceduralSky({
      sunDirection: middaySun,
      cloudCover: 1.5,
    })).toThrow(RangeError)
    expect(() => proceduralSky({sunDirection: [0, 0, 0]})).toThrow(RangeError)
  })
  test('the end walls stop below the lunettes, which carry their cladding on up to the vault', () => {
    for (const wall of walls) {
      if (wall.room === 'lobby' && !wall.id.startsWith('lobby-attic_')) {
        expect(wall.height + 0.3).toBeCloseTo(lobbyVault.springY, 9)
      }
    }
  })
})
