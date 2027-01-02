import type {Wall} from '../../src/lib/placement/wallGeometry.ts'
import type {BufferGeometry} from 'three/webgpu'

import {afterAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {lerp} from 'math'
import {DoubleSide, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Triangle, Vector3} from 'three/webgpu'

import {architectureGeometry, createArchitectureGeometry, wallFace, wallOpeningTrim} from '../../src/lib/gallery/architecture.ts'
import {baseboardBandFront, baseboardCapFront, baseboardCapHeight, corniceBands, defaultBaseboardHeight} from '../../src/lib/gallery/architectureDimensions.ts'
import {bastionMouth, lodgeSpurWidth, lodgeSpurX} from '../../src/lib/gallery/bastion.ts'
import {lodgeSpur} from '../../src/lib/gallery/bastionNetwork.ts'
import miterCorners from '../../src/lib/gallery/cornerMiters.ts'
import corridor, {corridorLanding, corridorPassage, corridorUnlined} from '../../src/lib/gallery/corridor.ts'
import {insidePolygon, polygonArea} from '../../src/lib/gallery/floorPolygons.ts'
import lodge, {lodgeEastWindow} from '../../src/lib/gallery/lodge.ts'
import LodgeEastWindowGeometry from '../../src/lib/gallery/LodgeEastWindowGeometry.ts'
import UpholsteredSeatGeometry from '../../src/lib/gallery/lodgeInterior/UpholsteredSeatGeometry.ts'
import Passage from '../../src/lib/gallery/passages/Passage.ts'
import RouteVaultGeometry from '../../src/lib/gallery/passages/RouteVaultGeometry.ts'
import TimberGeometry from '../../src/lib/gallery/passages/TimberGeometry.ts'
import VaultGeometry from '../../src/lib/gallery/passages/VaultGeometry.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import knottingham from '../../src/worlds/knottingham/index.ts'
import walls from './fixtures/gallery.ts'

await RAPIER.init()
const material = new MeshBasicMaterial({side: DoubleSide})
const disposables: Array<{dispose: () => void}> = [material]
afterAll(() => {
  for (const item of disposables) {
    item.dispose()
  }
})
const wallById = (id: string) => walls.find(wall => wall.id === id)!
/** The wall’s architecture as world-space meshes, tagged by part. */
function wallMeshes(wall: Wall) {
  const geometry = createArchitectureGeometry(wall)
  disposables.push(geometry)
  const place = (part: BufferGeometry, name: string) => {
    const mesh = new Mesh(part, material)
    mesh.name = `${wall.id}/${name}`
    mesh.position.set(...wall.center)
    mesh.rotation.y = wall.rotation
    mesh.updateMatrixWorld()
    return mesh
  }
  return [place(geometry.surface, 'surface'), ...geometry.trim.map(part => place(part, 'trim')), ...geometry.cornice.map((part, i) => place(part, `cornice-${i}`))]
}
/** The nearest hits along a ray, keeping every surface that lies at the same distance as the first. */
function nearestHits(meshes: Array<Mesh>, origin: Vector3, direction: Vector3) {
  const raycaster = new Raycaster(origin, direction.normalize())
  const hits = raycaster.intersectObjects(meshes, false)
  expect(hits.length).toBeGreaterThan(0)
  return hits.filter(hit => hit.distance - hits[0].distance < 1e-4)
}
const mitered = (list: ReadonlyArray<Wall>, id: string) => list.find(wall => wall.id === id)?.miters
/** the passage’s walls as bare surfaces */
const passageSurfaces = (passage: Passage) => passage.walls.flatMap(wall => wallMeshes({
  ...wall,
  trimStyle: 'none',
}))
const horizontal = (x: number, z: number) => {
  const direction = new Vector3(x, 0, z)
  return direction.normalize()
}
/** the direction a wall’s face looks into its room */
const inward = (wall: Wall) => horizontal(Math.sin(wall.rotation), Math.cos(wall.rotation))
/** Where the plaster faces of two walls meet, at floor level. */
function facesMeet(a: Wall, b: Wall) {
  const [na, nb] = [inward(a), inward(b)]
  // Each face lies wallFace in front of its wall’s plane through the center.
  const da = wallFace + a.center[0] * na.x + a.center[2] * na.z
  const db = wallFace + b.center[0] * nb.x + b.center[2] * nb.z
  const determinant = na.x * nb.z - na.z * nb.x
  return new Vector3((da * nb.z - db * na.z) / determinant, a.center[1], (na.x * db - nb.x * da) / determinant)
}
/** how far a trim end slants back per meter out of its wall at the bay’s 135° corners */
const bayMiter = Math.SQRT2 - 1
describe('inside corners of room walls', () => {
  test('every room corner miters both walls, on all three levels', () => {
    for (const id of ['lodge-south', 'vesper-north', 'salon-west']) {
      expect(mitered(walls, id)).toEqual([1, 1])
    }
    // The Lodge’s bay turns by 45° at each of its four corners, so its trim ends slant back less than in a right angle.
    for (const [id, miters] of [['lodge-west', [1, bayMiter]], ['lodge-northwest', [bayMiter, bayMiter]], ['lodge-north', [bayMiter, bayMiter]], ['lodge-northeast', [bayMiter, bayMiter]], ['lodge-east', [bayMiter, 1]]] as const) {
      for (const [end, miter] of miters.entries()) {
        expect(mitered(walls, id)![end]).toBeCloseTo(miter, 8)
      }
    }
    // Walls that run on in a straight line, or open into a doorway, keep square ends.
    expect(mitered(walls, 'lobby-west')).toEqual([1, 0])
    expect(mitered(walls, 'lobby-extension_west')).toEqual([0, 1])
    for (const wall of knottingham.walls) {
      expect(wall.miters).toEqual([1, 1])
    }
  })
  test('the two bands of a corner slant along its bisector, whatever its angle, unless their trim differs', () => {
    const base = {
      room: 'lobby',
      height: 5.5,
      width: 4,
    } as const
    const inside = miterCorners([
      {
        ...base,
        id: 'a',
        center: [2, 0, 0],
        rotation: 0,
      },
      {
        ...base,
        id: 'b',
        center: [0, 0, 2],
        rotation: Math.PI / 2,
      },
    ])
    expect(inside.map(wall => wall.miters)).toEqual([[1, 0], [0, 1]])
    const plain = miterCorners([inside[0], {
      ...inside[1],
      trimStyle: 'plain',
    }])
    expect(plain.map(wall => wall.miters)).toEqual([undefined, undefined])
    // Turned by 45° instead of 90°, like a bay’s corner, the bands meet on the wider angle’s bisector.
    const obtuse = miterCorners([inside[0], {
      ...inside[1],
      center: [-Math.SQRT2, 0, Math.SQRT2],
      rotation: Math.PI / 4,
    }])
    expect(obtuse[0].miters![0]).toBeCloseTo(bayMiter, 8)
    expect(obtuse[0].miters![1]).toBe(0)
    expect(obtuse[1].miters![0]).toBe(0)
    expect(obtuse[1].miters![1]).toBeCloseTo(bayMiter, 8)
  })
  // Where both walls ran their baseboards and cornices into the corner, the bands overlapped with shared tops, bottoms and fronts.
  // The casings of the tunnel’s doorway and the Corridor’s fill the corners beside them, of the east wall and of the bay’s back wall, up to their arches’ springing, so only the cornices meet there.
  for (const [first, second, baseboard] of [['lodge-south', 'lodge-east', true], ['lodge-south', 'lodge-west', true], ['vesper-north', 'vesper-west', true], ['sienna-north', 'sienna-east', true], ['sienna-south', 'sienna-west', true], ['sienna-vestibule_north', 'sienna-vestibule_west', true], ['lodge-northwest', 'lodge-west', true], ['lodge-northwest', 'lodge-north', false], ['lodge-north', 'lodge-northeast', false], ['lodge-northeast', 'lodge-east', false]] as const) {
    test(`${first} and ${second} meet with single, mitered trim surfaces`, () => {
      const a = wallById(first)
      const b = wallById(second)
      const meshes = [...wallMeshes(a), ...wallMeshes(b)]
      const corner = facesMeet(a, b)
      const floorY = a.center[1]
      const top = a.height
      // Off the miter line, a point in front of both faces lies on only one wall’s band.
      for (const [alongA, alongB] of [[0.04, 0.09], [0.09, 0.04]]) {
        const point = corner.clone().addScaledVector(inward(a), alongA).addScaledVector(inward(b), alongB)
        // the baseboard’s cap from above, the cornice’s lower band from below and its upper band from above
        const probes = [
          ...baseboard ? [[floorY + 1, -1, floorY + defaultBaseboardHeight]] as const : [],
          [floorY + top - 1, 1, floorY + top - 0.47],
          [floorY + top + 0.25, -1, floorY + top - 0.105],
        ] as const
        for (const [y, direction, expected] of probes) {
          const hits = nearestHits(meshes, new Vector3(point.x, y, point.z), new Vector3(0, direction, 0))
          expect(hits.map(hit => hit.object.name)).toHaveLength(1)
          expect(hits[0].point.y).toBeCloseTo(expected, 4)
        }
      }
    })
  }
  test('the bay’s 45° walls start behind the casings of the Lodge’s doorways beside them', () => {
    for (const [doorway, name, diagonal] of [['lodge-north', 'corridor', 'lodge-northwest'], ['lodge-north', 'corridor', 'lodge-northeast'], ['lodge-east', 'bastion', 'lodge-northeast']] as const) {
      const wall = wallById(doorway)
      const bay = wallById(diagonal)
      const hole = wall.holes!.find(value => value.name === name)!
      /** how far in front of the 45° wall’s log face the point lies */
      const inFront = (point: Vector3) => point.x * inward(bay).x + point.z * inward(bay).z - (bay.center[0] * inward(bay).x + bay.center[2] * inward(bay).z) - wallFace
      // The casing’s outer edge toward the bay, on the log face.
      const edges = [-1, 1].map(side => new Vector3(...wallPosition(wall, hole.u + side * (hole.width / 2 + wallOpeningTrim), wall.center[1], wallFace)))
      expect(Math.min(...edges.map(inFront))).toBeGreaterThan(0.03)
    }
  })
  test('the Lodge’s widened doorway keeps a plumb reveal beside the bay', () => {
    const bay = wallById('lodge-northeast')
    const east = wallById('lodge-east')
    const hole = east.holes![0]
    // The east wall runs north to south from its −x end; its doorway’s north jamb is the hole’s −u edge.
    const jambZ = east.center[2] + hole.u - hole.width / 2
    const meshes = [...wallMeshes(bay), ...wallMeshes(east)]
    // below the arch’s springing line, where the jamb is plumb
    for (const y of [0.2, 0.41, 1.1]) {
      // Across the jamb, from inside the doorway toward the north wall.
      const hits = nearestHits(meshes, new Vector3(east.center[0] - 0.05, lodge.floorY + y, jambZ + 0.5), new Vector3(0, 0, -1))
      expect(hits).toHaveLength(1)
      expect(hits[0].object.name).toBe('lodge-east/surface')
      expect(hits[0].point.z).toBeCloseTo(jambZ, 4)
    }
  })
})
describe('inside corners of walls that share only some of their trim', () => {
  // the wall with a baseboard along a ramp, whose first meters lie level, and the level one; the Oculus’ south wall between its side walls; the end of the spur, taller than its sides and without a cornice
  for (const [first, second, cornice] of [['bastion-curve_wall_1', 'bastion-curve_wall_2', true], ['oculus-east', 'oculus-south', true], ['oculus-west', 'oculus-south', true], ['bastion-lodge-spur_wall_2', 'bastion-lodge-spur_end', false], ['bastion-lodge-spur_wall_3', 'bastion-lodge-spur_end', false]] as const) {
    test(`${first} and ${second} share no surface of their trim`, () => {
      const [a, b] = [wallById(first), wallById(second)]
      const meshes = [...wallMeshes(a), ...wallMeshes(b)]
      const corner = facesMeet(a, b)
      const [floor] = b.center.slice(1)
      const height = b.baseboardHeight ?? defaultBaseboardHeight
      for (const [alongA, alongB, owner] of [[0.04, 0.09, a], [0.09, 0.04, b], [0.06, 0.07, a], [0.07, 0.06, b]] as const) {
        const point = corner.clone().addScaledVector(inward(a), alongA).addScaledVector(inward(b), alongB)
        const probes = [
          [floor + height + 0.5, -1, floor + height, 'trim'],
          ...cornice ? [[floor + b.height + 0.25, -1, floor + b.height - 0.105, 'cornice-1']] as const : [],
        ] as const
        for (const [y, direction, expected, part] of probes) {
          const hits = nearestHits(meshes, new Vector3(point.x, y, point.z), new Vector3(0, direction, 0))
          expect(hits.map(hit => hit.object.name)).toEqual([`${owner.id}/${part}`])
          expect(hits[0].point.y).toBeCloseTo(expected, 4)
        }
      }
    })
  }
})
/** where a wall ends at its −x end, −1, or its +x end, 1, on its center line, and where its face looks there */
function endOf(wall: Wall, side: number) {
  const u = side * wall.width / 2
  const [x, , z] = wallPosition(wall, u, 0, 0)
  const rotation = wall.rotation - (wall.curveRadius ? u / wall.curveRadius : 0)
  return {
    x,
    z,
    // on along the wall, away from its end
    toward: horizontal(-side * Math.cos(rotation), side * Math.sin(rotation)),
    face: horizontal(Math.sin(rotation), Math.cos(rotation)),
  }
}
/** Where the planes `depth` meters in front of both walls’ center lines meet, at their ends. */
function edgeAt(a: ReturnType<typeof endOf>, b: typeof a, depth: number) {
  const da = depth + a.x * a.face.x + a.z * a.face.z
  const db = depth + b.x * b.face.x + b.z * b.face.z
  const determinant = a.face.x * b.face.z - a.face.z * b.face.x
  return new Vector3((da * b.face.z - db * a.face.z) / determinant, 0, (a.face.x * db - b.face.x * da) / determinant)
}
/** Two walls round an outside corner, each with its end there. Of stairs, the raking wall’s foot lies under the steps. */
const outsideCorners: ReadonlyArray<readonly [string, -1 | 1, string, -1 | 1]> = [
  ['bastion-curve_wall_3', -1, 'bastion-curve_wall_13', 1],
  // from the arc round the apse’s shoulder to the first of the chords, and on from chord to chord
  ['bastion-curve_wall_7', 1, 'bastion-curve_wall_8', -1],
  ['bastion-curve_wall_8', 1, 'bastion-curve_wall_9', -1],
  ['bastion-curve_wall_9', 1, 'bastion-curve_wall_10', -1],
  ['bastion-curve_wall_10', 1, 'bastion-curve_wall_11', -1],
  ['bastion-climb_approach_wall_2', 1, 'bastion-climb_approach_wall_4', -1],
  // the elbows, where one of the walls runs on past the other’s center line
  ['bastion-climb_mouth_wall_0', 1, 'bastion-climb_mouth_wall_1', -1],
  ['bastion-mouth_wall_0', 1, 'bastion-mouth_wall_1', -1],
  ['hallway-crossing_south_east', 1, 'hallway-alcove_east', -1],
  ['hallway-alcove_west', 1, 'hallway-crossing_south_west', -1],
  ['hallway-corner_west', 1, 'hallway-crossing_south_east', -1],
  ['hallway-crossing_head_west', 1, 'hallway-west_south', -1],
  // level walls and the raking ones of flights down and up from them
  ['hallway-stairs_east_lower_north', 1, 'hallway-corner_west', -1],
  ['hallway-crossing_north', 1, 'hallway-stairs_east_upper_west', -1],
  ['hallway-stairs_east_upper_west', 1, 'hallway-east_south', -1],
  ['hallway-stairs_west_east', 1, 'hallway-landing_north', -1],
  ['hallway-west_south', 1, 'hallway-stairs_west_east', -1],
  ['hallway-west_inner', 1, 'hallway-stairs_crossing_north', -1],
  ['exhibition-west_north_stub', 1, 'exhibition-north_west', -1],
  ['exhibition-east_south_stub', 1, 'exhibition-south_east', -1],
  ['exhibition-stairs_east_display_landing_north', 1, 'exhibition-stairs_east_display_return_north', -1],
]
// Two walls round the corner of a pillar at the origin, their faces turned outward, the one on along +x, the other along +z.
const pillar = (first: Partial<Wall> = {}, second: Partial<Wall> = {}) => miterCorners([
  {
    room: 'lobby',
    height: 5.5,
    width: 4,
    id: 'a',
    center: [2, 0, 0],
    rotation: Math.PI,
    ...first,
  },
  {
    room: 'lobby',
    height: 5.5,
    width: 4,
    id: 'b',
    center: [0, 0, 2],
    rotation: -Math.PI / 2,
    ...second,
  },
])
/** how far the wall’s part reaches past the corner, the −x end of the pillar’s second wall */
const reach = (wall: Wall, part: 'cornice' | 'surface' | 'trim') => {
  const geometry = createArchitectureGeometry(wall)
  disposables.push(geometry)
  return Math.max(...[geometry[part]].flat().map(({boundingBox}) => -boundingBox!.min.x)) - wall.width / 2
}
/** Two walls each that meet past an opening right at the end of a third, and where that one ends there. */
const throughOpenings = [
  ['bastion-curve_wall_11', 1, 'bastion-link_wall_0', -1, 'bastion-curve_wall_12', -1],
  ['bastion-link_wall_1', 1, 'bastion-curve_wall_14', -1, 'bastion-curve_wall_12', 1],
] as const
/** Expects both walls to meet in one edge at the given ends, from their plaster to the farthest band, for eyes and orbs. */
function expectOneEdge(pair: readonly [Wall, Wall], firstSide: -1 | 1, secondSide: -1 | 1) {
  const ends = [endOf(pair[0], firstSide), endOf(pair[1], secondSide)]
  const meshes = pair.flatMap(wallMeshes)
  const world = new RAPIER.World({
    x: 0,
    y: 0,
    z: 0,
  })
  try {
    for (const wall of pair) {
      const turn = new Quaternion
      turn.setFromAxisAngle(new Vector3(0, 1, 0), wall.rotation)
      for (const [vertices, indices] of architectureGeometry(wall).collision) {
        world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices).setTranslation(...wall.center).setRotation(turn))
      }
    }
    world.step()
    const feet = pair.map((wall, index) => wall.center[1] + (wall.slope ?? 0) * [firstSide, secondSide][index] * wall.width / 2)
    const floor = Math.max(...feet)
    // Hung from the same height over the floor, whatever lies buried under it.
    const {baseboardHeight = defaultBaseboardHeight, baseboardCapHeight: capHeight = baseboardCapHeight} = pair[feet.indexOf(floor)]
    const layers: Array<readonly [depth: number, y: number, collides: boolean]> = [
      [wallFace, floor + 1.3, true],
      [baseboardBandFront, floor + 0.05, true],
      [baseboardBandFront, floor + baseboardHeight - capHeight - 0.01, true],
      [baseboardCapFront, floor + baseboardHeight - capHeight + 0.01, true],
      [baseboardCapFront, floor + baseboardHeight - 0.01, true],
      ...pair[0].cornice === false ? [] : corniceBands.map(({drop, front}) => [front, floor + pair[0].height - drop, false] as const),
    ]
    for (const [depth, y, collides] of layers) {
      const edge = edgeAt(ends[0], ends[1], depth).setY(y)
      for (const [index, {face, toward}] of ends.entries()) {
        // Straight at each wall’s own face, from a millimeter beside the edge on, or as far as a curved one runs straight, which an open wedge or the other wall’s end would leave behind or in front.
        for (const beside of pair[index].curveRadius ? [0.001, 0.02] : [0.001, 0.02, 0.08]) {
          const origin = edge.clone().addScaledVector(toward, beside).addScaledVector(face, 0.5)
          const direction = face.clone().negate()
          const hits = nearestHits(meshes, origin, direction)
          expect(hits).toHaveLength(1)
          expect(hits[0].object.name).toStartWith(`${pair[index].id}/`)
          expect(hits[0].distance).toBeCloseTo(0.5, 3)
          expect(Math.abs(hits[0].normal!.clone().transformDirection(hits[0].object.matrixWorld).dot(face))).toBeCloseTo(1, 3)
          if (collides) {
            expect(world.castRay(new RAPIER.Ray(origin, direction), 1, true)!.timeOfImpact).toBeCloseTo(0.5, 3)
          }
        }
        // Past the edge, neither its face nor its end goes on.
        const past = edge.clone().addScaledVector(toward, -0.001).addScaledVector(face, 0.5)
        const beyond = new Raycaster(past, face.clone().negate(), 0, 0.5005)
        expect(beyond.intersectObjects(meshes).filter(({object}) => object.name.startsWith(`${pair[index].id}/`))).toHaveLength(0)
      }
    }
    // The caps lie level up to the miter, one on either side of it.
    for (const depth of [0.12, 0.18, 0.24]) {
      const miter = edgeAt(ends[0], ends[1], depth)
      for (const [index, {toward}] of ends.entries()) {
        const above = miter.clone().addScaledVector(toward, 0.002).setY(floor + 1)
        const hits = nearestHits(meshes, above, new Vector3(0, -1, 0))
        expect(hits).toHaveLength(1)
        expect(hits[0].object.name).toBe(`${pair[index].id}/trim`)
        expect(hits[0].point.y).toBeCloseTo(floor + baseboardHeight, 4)
      }
    }
  } finally {
    world.free()
  }
}
describe('outside corners of room walls', () => {
  for (const [first, firstSide, second, secondSide] of outsideCorners) {
    test(`${first} and ${second} meet in one edge, from their plaster to the farthest band, for eyes and orbs`, () => {
      expectOneEdge([wallById(first), wallById(second)], firstSide, secondSide)
    })
  }
  for (const curveRadius of [6, 1, 0.55, -0.55, -1, -6]) {
    test(`a quarter turn on a radius of ${curveRadius} m meets a straight wall in one edge`, () => {
      const wall = {
        room: 'lobby',
        height: 5.5,
      } as const
      const curved: Wall = {
        ...wall,
        id: 'curved',
        center: [0, 0, 0],
        rotation: 0,
        width: Math.abs(curveRadius) * Math.PI / 2,
        curveRadius,
      }
      // straight back from the curve’s −x end, behind its face
      const {x, z, face} = endOf(curved, -1)
      const [first, second] = miterCorners([curved, {
        ...wall,
        id: 'straight',
        center: [x - face.x * 2, 0, z - face.z * 2],
        rotation: Math.atan2(face.x, face.z) - Math.PI / 2,
        width: 4,
      }])
      expect(first.miters).toEqual([-1, 0])
      expect(second.miters).toEqual([0, -1])
      expectOneEdge([first, second], -1, 1)
    })
  }
  // Both walls of the tunnel under the landing meet the curve’s behind the thin ends of the wall its arch opens in, which their baseboards run past.
  for (const [first, firstSide, second, secondSide, opened, openedSide] of throughOpenings) {
    test(`the baseboards of ${first} and ${second} meet through the opening between them, in front of what is left of ${opened}`, () => {
      const pair = [wallById(first), wallById(second)]
      const ends = [endOf(pair[0], firstSide), endOf(pair[1], secondSide)]
      const meshes = [...pair, wallById(opened)].flatMap(wallMeshes)
      const floor = -6
      for (const [depth, y] of [[baseboardBandFront, floor + 0.05], [baseboardBandFront, floor + 0.29], [baseboardCapFront, floor + 0.31], [baseboardCapFront, floor + 0.39]] as const) {
        const edge = edgeAt(ends[0], ends[1], depth).setY(y)
        for (const [index, {face, toward}] of ends.entries()) {
          const hits = nearestHits(meshes, edge.clone().addScaledVector(toward, 0.001).addScaledVector(face, 0.5), face.clone().negate())
          expect(hits.map(hit => hit.object.name)).toEqual([`${pair[index].id}/trim`])
          expect(hits[0].distance).toBeCloseTo(0.5, 3)
        }
      }
      for (const depth of [0.12, 0.18, 0.24]) {
        for (const [index, {toward}] of ends.entries()) {
          const hits = nearestHits(meshes, edgeAt(ends[0], ends[1], depth).addScaledVector(toward, 0.002).setY(floor + 1), new Vector3(0, -1, 0))
          expect(hits.map(hit => hit.object.name)).toEqual([`${pair[index].id}/trim`])
          expect(hits[0].point.y).toBeCloseTo(floor + 0.4, 4)
        }
      }
      // All over the thin end of the wall beside the opening, a single surface shows, from above and from the front.
      const {x, z, toward, face} = endOf(wallById(opened), openedSide)
      for (const along of [0.005, 0.03, 0.055, 0.08, 0.1]) {
        const end = new Vector3(x, floor, z).addScaledVector(toward, along)
        for (const depth of [0.11, 0.15, 0.19, 0.21, 0.245]) {
          expect(nearestHits(meshes, end.clone().addScaledVector(face, depth).setY(floor + 1), new Vector3(0, -1, 0))).toHaveLength(1)
        }
        for (const y of [0.05, 0.29, 0.31, 0.39]) {
          expect(nearestHits(meshes, end.clone().addScaledVector(face, 0.5).setY(floor + y), face.clone().negate())).toHaveLength(1)
        }
      }
    })
  }
  test('they are all there are in the gallery with the same trim on both sides', () => {
    const joined = walls.flatMap(wall => [-1, 1].filter((_, end) => ((wall.baseboardMiters ?? wall.miters)?.[end] ?? 0) < 0).map(side => `${wall.id} ${side}`))
    expect(joined.toSorted()).toEqual([...outsideCorners, ...throughOpenings].flatMap(([a, sideA, b, sideB]) => [`${a} ${sideA}`, `${b} ${sideB}`]).toSorted())
  })
  test('plaster and trim both run on to the bisector', () => {
    const [a, b] = pillar()
    expect(a.miters).toEqual([0, -1])
    expect(b.miters).toEqual([-1, 0])
    expect(b.outsideCorners).toEqual([{
      inset: 0,
      slant: 1,
    }, null])
    expect(reach(b, 'surface')).toBeCloseTo(wallFace, 6)
    expect(reach(b, 'trim')).toBeCloseTo(baseboardCapFront, 6)
    expect(reach(b, 'cornice')).toBeCloseTo(0.34, 6)
  })
  test('trim without a counterpart ends square in line with the other wall’s face', () => {
    // Without its cornice, the other wall still shares its baseboard.
    const [, bare] = pillar({cornice: false})
    expect(bare.miters).toBeUndefined()
    expect(bare.baseboardMiters).toEqual([-1, 0])
    expect(reach(bare, 'trim')).toBeCloseTo(baseboardCapFront, 6)
    expect(reach(bare, 'cornice')).toBeCloseTo(wallFace, 6)
    // and a taller baseboard still its cornice
    const [, tall] = pillar({baseboardHeight: 0.4})
    expect(tall.miters).toEqual([-1, 0])
    expect(tall.baseboardMiters).toEqual([0, 0])
    expect(reach(tall, 'trim')).toBeCloseTo(wallFace, 6)
    expect(reach(tall, 'cornice')).toBeCloseTo(0.34, 6)
    const [, plain] = pillar({trimStyle: 'plain'})
    expect(plain.miters).toBeUndefined()
    for (const part of ['surface', 'trim', 'cornice'] as const) {
      expect(reach(plain, part)).toBeCloseTo(wallFace, 6)
    }
  })
  test('every face cut or turned level at a corner keeps the normal of the side it shows', () => {
    const triangle = new Triangle
    const [across, facing, shading, normal] = Array.from({length: 4}, () => new Vector3)
    const turning = walls.filter(({outsideCorners: corners}) => corners)
    for (const wall of turning) {
      const geometry = createArchitectureGeometry(wall)
      disposables.push(geometry)
      for (const part of [geometry.surface, ...geometry.trim, ...geometry.cornice]) {
        const index = part.index!
        for (let i = 0; i < index.count; i += 3) {
          const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as const
          triangle.setFromAttributeAndIndices(part.getAttribute('position'), ...corners)
          // Cuts through a corner of a triangle leave a few without any area, which draw nothing.
          if (triangle.getArea() < 1e-9) {
            continue
          }
          triangle.getNormal(facing)
          shading.set(0, 0, 0)
          for (const vertex of corners) {
            shading.add(normal.fromBufferAttribute(part.getAttribute('normal'), vertex))
            expect(normal.length()).toBeCloseTo(1, 4)
          }
          expect(across.crossVectors(facing, shading.divideScalar(3)).length()).toBeLessThan(0.08)
          expect(facing.dot(shading)).toBeGreaterThan(0.9)
        }
      }
    }
  })
  test('the texture of the plaster runs on at its scale', () => {
    const [, wall] = pillar()
    const {surface} = createArchitectureGeometry(wall)
    disposables.push(surface)
    const [position, normal, uv] = ['position', 'normal', 'uv'].map(name => surface.getAttribute(name))
    const front = Array.from({length: position.count}, (_, vertex) => vertex).filter(vertex => normal.getZ(vertex) > 0.99)
    expect(front.length).toBeGreaterThan(0)
    for (const vertex of front) {
      expect(uv.getX(vertex)).toBeCloseTo(position.getX(vertex) / wall.width + 0.5, 6)
    }
  })
  test('a wall opened down to the floor right at the corner leaves its jamb to the other wall’s end', () => {
    const open = pillar({}, {holes: [{
      u: -1.5,
      width: 1,
      height: 2.5,
      profile: 'rectangle',
    }]})
    expect(open.every(wall => !wall.outsideCorners && !wall.miters)).toBe(true)
  })
  test('walls on different floors, free ends, a wall’s two faces and walls behind a third stay square', () => {
    expect(pillar({center: [2, 8, 0]}).every(wall => !wall.outsideCorners)).toBe(true)
    expect(pillar({
      center: [2, 0, 0],
      rotation: 0,
    }).every(wall => !wall.outsideCorners && !wall.miters)).toBe(true)
    expect(pillar({
      center: [0, 0, 2],
      rotation: Math.PI / 2,
    }).every(wall => !wall.outsideCorners && !wall.miters)).toBe(true)
    // The tunnel under the landing starts behind the wall its arch opens in.
    for (const id of ['bastion-link_wall_0', 'bastion-link_wall_1', 'bastion-curve_wall_12', 'bastion-curve_wall_14', 'hallway-stairs_solar_east', 'hallway-back_north']) {
      expect(wallById(id).outsideCorners).toBeUndefined()
    }
  })
  test('neither the order of the walls nor an earlier pass changes how they join', () => {
    expect(miterCorners(walls)).toEqual([...walls])
    expect(miterCorners(walls.toReversed()).toReversed()).toEqual([...walls])
  })
  test('geometry caching distinguishes outside corners', () => {
    const wall = wallById('corridor-wall_2')
    expect(architectureGeometry(wall)).toBe(architectureGeometry({...wall}))
    expect(architectureGeometry({
      ...wall,
      outsideCorners: undefined,
    })).not.toBe(architectureGeometry(wall))
  })
  test('no cornice pierces the vaults that meet over the inside of the mouths’ elbows', () => {
    for (const id of ['bastion-mouth_wall_0', 'bastion-mouth_wall_1', 'bastion-climb_mouth_wall_0', 'bastion-climb_mouth_wall_1']) {
      expect(wallById(id).cornice).toBe(false)
    }
  })
})
describe('passage elbows', () => {
  for (const passage of [corridorPassage, corridorLanding, bastionMouth]) {
    test(`${passage.id}: walls close the inner corner of every elbow`, () => {
      const meshes = passageSurfaces(passage)
      const half = passage.width / 2
      for (const [i, [inner]] of passage.junctions.entries()) {
        const [x, z] = passage.path[i + 1]
        // The corner of both walls’ faces lies on the line from the elbow’s middle to the corner of their center lines inside the turn, as far before it as the faces stand in front of their walls’ center lines are to half the width.
        const faceCorner = new Vector3(lerp(inner[0], x, wallFace / half), passage.floorY + 1.6, lerp(inner[1], z, wallFace / half))
        const origin = new Vector3(x, passage.floorY + 1.6, z)
        // Aimed just past the corner of the faces, into what was an open wedge between both walls’ ends.
        const toCorner = faceCorner.clone().sub(origin).normalize()
        const target = faceCorner.clone().addScaledVector(toCorner, 0.03)
        const hits = nearestHits(meshes, origin, target.clone().sub(origin))
        expect(hits[0].distance).toBeLessThan(origin.distanceTo(faceCorner) + 1e-3)
      }
    })
  }
  test('timber passages roof only their elbows with slabs, below which the linings stop', () => {
    // Round the Lodge’s bay, the corridor turns by a right angle and twice by 45°, then by 45° onto the diagonal flight; the landing turns by 45° off it into the vestibule.
    for (const [passage, turns] of [[corridorPassage, [Math.PI / 2, Math.PI / 4, Math.PI / 4, Math.PI / 4]], [corridorLanding, [Math.PI / 4]]] as const) {
      expect(passage.junctions).toHaveLength(turns.length)
      for (const [i, junction] of passage.junctions.entries()) {
        const [x, z] = passage.path[i + 1]
        expect(insidePolygon(junction, x, z)).toBe(true)
        // Two right triangles, each as long as the passage is wide and reaching as far into the next span as its elbow does.
        expect(polygonArea(junction)).toBeCloseTo(passage.width ** 2 * Math.tan(turns[i] / 2), 6)
        expect(passage.spans[i].length - passage.spans[i].to).toBeCloseTo(passage.width / 2 * Math.tan(turns[i] / 2), 9)
        expect(passage.spans[i + 1].from).toBeCloseTo(passage.width / 2 * Math.tan(turns[i] / 2), 9)
      }
    }
    const geometry = TimberGeometry.passage(corridorPassage, [], corridorUnlined)
    disposables.push(geometry)
    // Along a span, the lining’s crown is the ceiling, in the plane a slab’s underside would occupy; along the diagonal round the Lodge’s bay, too.
    const mesh = new Mesh(geometry.shell, material)
    const {start, end} = corridorPassage.spans[2]
    const upward = new Raycaster(new Vector3((start[0] + end[0]) / 2, corridorPassage.floorY + 1, (start[1] + end[1]) / 2), new Vector3(0, 1, 0))
    const hit = upward.intersectObject(mesh)[0]
    expect(hit.point.y).toBeCloseTo(corridorPassage.floorY + corridorPassage.height, 5)
    // The long hall, which the lining leaves out, rises under its own roof instead.
    const [x, z] = corridor.center
    const intoHall = new Raycaster(new Vector3(x, corridorPassage.floorY + 1, z), new Vector3(0, 1, 0))
    expect(intoHall.intersectObject(mesh)).toHaveLength(0)
    // Straight passages have no elbows.
    const straight = new Passage('straight', 'lodge', [[0, 0], [0, 6]], 0)
    expect(straight.junctions).toEqual([])
  })
  test('vault ribs never overlap, even on a short run before an elbow', () => {
    const vault = new VaultGeometry(bastionMouth)
    disposables.push(vault)
    const mesh = new Mesh(vault.ribs, material)
    const radius = bastionMouth.width / 2
    const spring = bastionMouth.floorY + bastionMouth.height - radius
    for (const [i, {start, end}] of bastionMouth.spans.entries()) {
      const direction = horizontal(end[0] - start[0], end[1] - start[1])
      // Through the ribs’ crowns, along the span, a little off its axis, where the triangles of the ribs’ faces meet.
      const origin = new Vector3(start[0], spring + radius - 0.04, start[1])
      origin.addScaledVector(direction, i ? radius : -0.5).addScaledVector(new Vector3(-direction.z, 0, direction.x), 0.013)
      const raycaster = new Raycaster(origin, direction)
      const hits = raycaster.intersectObject(mesh)
      expect(hits.length).toBeGreaterThan(0)
      // Entering and leaving alternate; overlapping ribs would enter twice in a row.
      for (const [index, hit] of hits.entries()) {
        expect(Math.sign(hit.face!.normal.dot(direction))).toBe(index % 2 ? 1 : -1)
      }
    }
  })
  test('vaults close their spandrels toward an elbow, up to its ceiling', () => {
    const vault = new VaultGeometry(bastionMouth)
    disposables.push(vault)
    const mesh = new Mesh(vault.shell, material)
    const radius = bastionMouth.width / 2
    const [x, z] = bastionMouth.path[1]
    const elbow = new Vector3(x, 0, z)
    for (const [i, {start, end}] of bastionMouth.spans.entries()) {
      // From the elbow, back along the span it ends or ahead along the span it starts.
      const direction = i ? horizontal(end[0] - start[0], end[1] - start[1]) : horizontal(start[0] - end[0], start[1] - end[1])
      const across = new Vector3(-direction.z, 0, direction.x)
      for (const side of [-1, 1]) {
        // Beside the vault’s arch, just under the elbow’s ceiling, where the turn could look into the void behind the vault.
        for (const height of [bastionMouth.height - 0.05, bastionMouth.height - 0.6]) {
          const origin = elbow.clone().addScaledVector(across, side * (radius - wallFace - 0.15))
          origin.y = bastionMouth.floorY + height
          const raycaster = new Raycaster(origin, direction, 0, radius + 0.5)
          const hits = raycaster.intersectObject(mesh)
          expect(hits.length).toBeGreaterThan(0)
          expect(hits[0].distance).toBeLessThan(radius)
          expect(hits[0].distance).toBeGreaterThan(radius - wallFace - 0.05)
        }
      }
    }
  })
})
test('the reveal of the Lodge’s east window shares no plane with the Bastion’s stone it runs through', () => {
  const side = lodgeSpur.walls.find(wall => wall.holes?.some(hole => hole.name === 'lodge_window'))!
  const vault = new RouteVaultGeometry(lodgeSpur)
  const window = new LodgeEastWindowGeometry
  disposables.push(vault, window)
  const meshes = [...wallMeshes(side), new Mesh(vault.shell, material), new Mesh(window.lining, material)]
  const {z, width, bottom, top, border} = lodgeEastWindow
  const face = lodgeSpurX - lodgeSpurWidth / 2 + wallFace
  const middleY = (bottom + top) / 2
  const origin = new Vector3(lodgeSpurX, middleY, z)
  // Straight at the reveal’s jamb on the passage’s face, then from the passage’s middle at its jambs, sill and head within the stone’s depth, the head also where the vault’s shell takes over from the wall.
  const probes: Array<readonly [from: Vector3, target: readonly [number, number, number]]> = [
    [new Vector3(lodgeSpurX, middleY, z - width / 2 - border / 2), [face - 0.01, middleY, z - width / 2 - border / 2]],
    ...[-1, 1].map(edge => [origin, [face - 0.05, middleY, z + edge * width / 2]] as const),
    [origin, [face - 0.05, bottom, z]],
    ...[0.05, 0.2].map(depth => [origin, [face - depth, top, z]] as const),
  ]
  for (const [from, target] of probes) {
    const direction = new Vector3(...target)
    expect(nearestHits(meshes, from, direction.sub(from))).toHaveLength(1)
  }
})
describe('Lodge furniture', () => {
  for (const seats of [1, 3]) {
    test(`a ${seats}-seat frame keeps its rear and ends off the arms’ faces`, () => {
      const geometry = new UpholsteredSeatGeometry(seats)
      disposables.push(geometry)
      const mesh = new Mesh(geometry.leather, material)
      const {depth, armWidth} = UpholsteredSeatGeometry
      // From behind, across the arm and the back frame: one surface each, never two in the same plane.
      for (const [x, y] of [[geometry.width / 2 - armWidth / 2, 0.4], [0, 0.27], [0, 0.6], [geometry.width / 2 - 0.05, 0.27]]) {
        const hits = nearestHits([mesh], new Vector3(x, y, -2), new Vector3(0, 0, 1))
        expect(hits).toHaveLength(1)
      }
      // From the side, across the arm.
      for (const y of [0.3, 0.5]) {
        expect(nearestHits([mesh], new Vector3(3, y, -depth / 2 + 0.1), new Vector3(-1, 0, 0))).toHaveLength(1)
      }
    })
  }
})
