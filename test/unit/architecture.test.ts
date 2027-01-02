import type {Wall, WallOpening} from '../../src/lib/placement/wallGeometry.ts'

import {describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {clamp, lerp, remap} from 'math'
import {computeMeshVolume} from 'three-bvh-csg'
import {BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, ShapeUtils, Vector3} from 'three/webgpu'

import {colliderGeometry, createArchitectureGeometry, openingSegments, openingShape, wallFace, wallOpeningTrim} from '../../src/lib/gallery/architecture.ts'
import {baseboardCapHeight, defaultBaseboardHeight} from '../../src/lib/gallery/architectureDimensions.ts'
import openingOutline from '../../src/lib/gallery/openingOutline.ts'
import {insideOpening, openingArc, openingCircle, openingTop} from '../../src/lib/placement/wallGeometry.ts'
import walls, {galleryPlacement} from './fixtures/gallery.ts'

await RAPIER.init()
/** where a point of a wall’s flat layout, `u` along it and `depth` out of its center line, lies once the wall bends round its curve */
const bent = ({curveRadius: radius}: Wall, u: number, depth: number): readonly [number, number] => (radius ? [(radius - depth) * Math.sin(u / radius), radius - (radius - depth) * Math.cos(u / radius)] : [u, depth])
/** the area of an opening in its wall, a segmental arch’s segment over the rectangle up to where it springs, or a round opening’s circle */
const openingArea = (hole: WallOpening) => {
  if (hole.profile === 'round') {
    return Math.PI * openingCircle(hole).radius ** 2
  }
  const bottom = hole.bottom ?? 0
  if (hole.profile !== 'arch') {
    return hole.width * (hole.height - bottom)
  }
  const {radius, center} = openingArc(hole)
  const half = Math.asin(Math.min(1, hole.width / 2 / radius))
  const rise = hole.height - center - radius * Math.cos(half)
  return hole.width * (hole.height - rise - bottom) + radius ** 2 * (2 * half - Math.sin(2 * half)) / 2
}
/** how many of a part’s triangles lie on the plaster face of its flat wall, among those it draws and those it leaves out */
const backs = (part: BufferGeometry) => {
  const position = part.getAttribute('position')
  const corners = part.index ? part.index.count : position.count
  const drawn = Math.min(corners, part.drawRange.count)
  const counts = {
    drawn: 0,
    hidden: 0,
    hiddenElsewhere: 0,
  }
  for (let corner = 0; corner < corners; corner += 3) {
    const onPlaster = [0, 1, 2].every(offset => Math.abs(position.getZ(part.index ? part.index.getX(corner + offset) : corner + offset) - wallFace) < 1e-6)
    if (corner < drawn) {
      counts.drawn += Number(onPlaster)
    } else if (onPlaster) {
      counts.hidden++
    } else {
      counts.hiddenElsewhere++
    }
  }
  return counts
}
describe('physical mesh topology', () => {
  for (const indexed of [false, true]) {
    test(`welds render seams and removes degenerate faces without changing the source, indexed ${indexed}`, () => {
      const geometry = new BufferGeometry
      const positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
      const uv = Array.from({length: 18}, (_, i) => i / 18)
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
      if (indexed) {
        geometry.setIndex(Array.from({length: 9}, (_, i) => i))
      }
      const originalUv = [...geometry.getAttribute('uv').array]
      const originalIndex = geometry.index
      try {
        const [vertices, indices] = colliderGeometry(geometry)
        expect(vertices).toHaveLength(12)
        expect(indices).toHaveLength(6)
        const referencedVertices = new Set(indices)
        expect(referencedVertices.size).toBe(4)
        expect([...geometry.getAttribute('position').array]).toEqual(positions)
        expect([...geometry.getAttribute('uv').array]).toEqual(originalUv)
        expect(geometry.index).toBe(originalIndex)
        vertices[0] = 99
        expect(geometry.getAttribute('position').getX(0)).toBe(0)
      } finally {
        geometry.dispose()
      }
    })
  }
})
describe('boolean architecture', () => {
  const wallsWithOpenings = walls.filter(wall => wall.holes?.length)
  for (const wall of wallsWithOpenings) {
    test(`${wall.id}: curved openings match the visible solid and physical collision on both faces`, () => {
      const geometry = createArchitectureGeometry(wall)
      const material = new MeshBasicMaterial({side: DoubleSide})
      const meshes = [geometry.surface, ...geometry.trim].map(partGeometry => new Mesh(partGeometry, material))
      const world = new RAPIER.World({
        x: 0,
        y: 0,
        z: 0,
      })
      try {
        for (const [vertices, indices] of geometry.collision) {
          world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices))
        }
        world.step()
        for (const hole of wall.holes!) {
          // Sample the jambs, upper corners and crown, staying off exact cut edges, like the cuts that curve a wall through the middle of an opening.
          for (const offset of [-1.45, -1.19, -0.6, 0.013, 0.6, 1.19, 1.45]) {
            const u = hole.u + offset
            for (const y of [0.2, 1.62, 2.5, 3.2, 3.55, 3.75, 3.9, 4.1]) {
              if (y >= wall.height + 0.3 - 0.001) {
                continue
              }
              const opening = wall.holes!.find(candidate => insideOpening(candidate, u, y))
              const solid = Math.abs(u) <= wall.width / 2 && !opening
              for (const side of [-1, 1]) {
                // through the wall where it stands at u, which on a curved wall runs toward its curve’s center
                const [x, z] = bent(wall, u, side)
                const [toX, toZ] = bent(wall, u, -side)
                const origin = new Vector3(x, y + (wall.slope ?? 0) * u, z)
                const direction = new Vector3(toX - x, 0, toZ - z)
                direction.normalize()
                const ray = new Raycaster(origin, direction, 0, 2)
                expect(ray.intersectObject(meshes[0]).length > 0).toBe(solid)
                expect(ray.intersectObjects(meshes).length > 0).toBe(solid)
                expect(!!world.castRay(new RAPIER.Ray(origin, direction), 2, true)).toBe(solid || !!opening?.glassThickness)
              }
            }
          }
        }
        // An opening’s arch is cut into as few chords as keep within a millimeter of it; the cut is measured against them.
        const cutArea = (hole: WallOpening) => Math.abs(ShapeUtils.area(openingShape(hole, 0, hole.bottom ?? 0).getPoints(openingSegments(hole))))
        for (const hole of wall.holes!) {
          // The chords leave less than their millimeter along the arc of the opening they are cut for.
          const missing = openingArea(hole) - cutArea(hole)
          expect(missing).toBeGreaterThanOrEqual(-1e-12)
          expect(missing).toBeLessThanOrEqual(Math.PI * hole.width * 0.001)
        }
        const area = wall.width * (wall.height + 0.3) - wall.holes!.reduce((sum, hole) => sum + cutArea(hole), 0)
        // A curved wall is cut flat before it bends, which leaves the cut’s T-junctions a hair apart; its cut is measured flat.
        const flat = wall.curveRadius ? createArchitectureGeometry({
          ...wall,
          curveRadius: undefined,
        }) : geometry
        // Round an outside corner, the plaster runs on to the bisector, from where both walls’ center lines cross.
        const wedges = (wall.outsideCorners ?? []).reduce((sum, corner) => sum + (corner ? corner.slant * wallFace ** 2 / 2 - corner.inset * wallFace : 0), 0) * (wall.height + 0.3)
        expect(computeMeshVolume(flat.surface)).toBeCloseTo(area * wallFace + wedges, 3)
        if (flat !== geometry) {
          flat.dispose()
        }
        if (!wall.curveRadius) {
          expect(geometry.surface.boundingBox!.min.z).toBeCloseTo(0)
          expect(geometry.surface.boundingBox!.max.z).toBeCloseTo(wallFace)
        }
        for (const mesh of meshes) {
          for (const name of ['position', 'normal', 'uv']) {
            expect([...mesh.geometry.getAttribute(name).array].every(Number.isFinite)).toBe(true)
          }
        }
      } finally {
        world.free()
        material.dispose()
        geometry.dispose()
      }
    })
  }
  for (const wall of wallsWithOpenings) {
    test(`${wall.id}: doorway reveals have exactly one visible face through the plaster, baseboard and plinth`, () => {
      // A curved wall is cut flat before it bends; its cut is checked flat, and the bend through it above.
      const geometry = createArchitectureGeometry({
        ...wall,
        curveRadius: undefined,
      })
      const material = new MeshBasicMaterial
      try {
        const meshes = [geometry.surface, ...geometry.trim].map(partGeometry => new Mesh(partGeometry, material))
        for (const hole of wall.holes!) {
          for (const side of [-1, 1]) {
            // 40 cm past the jamb, or up to the casing of the next opening on that side at its height, if that comes first
            const jamb = hole.u + side * hole.width / 2
            const beside = wall.holes!.filter(other => other !== hole && (other.u - hole.u) * side > 0 && (other.bottom ?? 0) - wallOpeningTrim < hole.height && other.height + wallOpeningTrim > (hole.bottom ?? 0))
            // Classic doorway plinths extend another 6.5 cm beyond their casing, including beside bare openings.
            const clear = Math.min(0.4, ...beside.map(other => (other.u - side * (other.width / 2 + wallOpeningTrim + (other.casing === false || wall.trimStyle === 'plain' ? 0 : 0.065)) - jamb) * side - 0.01))
            for (const offsetY of [0.14, 0.393, 0.417, 0.613, 1.731]) {
              if (offsetY >= hole.height - (hole.bottom ?? 0)) {
                continue
              }
              const y = (hole.bottom ?? 0) + offsetY
              for (const z of [0.051, 0.092, 0.121, 0.183, 0.231, 0.259, 0.301]) {
                const classicDepth = y < 0.4 ? 0.325 : 0.27
                let depth = wall.trimStyle === 'plain' ? 0.25 : classicDepth
                // An opening that reaches the wall’s end has no reveal there.
                if (wall.width / 2 - side * jamb < 1e-3) {
                  depth = 0
                } else if (wall.trimStyle === 'none' || wall.baseboardInsets?.[side < 0 ? 0 : 1]) {
                  // Without trim, or where the baseboards of the next walls run over its own
                  depth = wallFace
                } else if (hole.casing === false) {
                  // Without a casing, only the baseboard stands out of the reveal; at a corner, it runs on square.
                  const baseboard = wall.baseboardHeight ?? defaultBaseboardHeight
                  // A sloping floor can bring the taller cap into a horizontal ray farther beyond the jamb.
                  // Sample both ends and intervening knots of the exposed baseboard along the ray.
                  const profile = wall.baseboardProfile
                  const floorAt = (u: number) => {
                    if (!profile) {
                      return 0
                    }
                    const above = profile.findIndex(([at]) => at >= u)
                    if (above === -1) {
                      return profile.at(-1)![1]
                    }
                    if (above === 0) {
                      return profile[0][1]
                    }
                    const [u0, y0] = profile[above - 1]
                    const [u1, y1] = profile[above]
                    return remap(u, u0, u1, y0, y1)
                  }
                  const end = hole.u + side * (hole.width / 2 + clear)
                  const floors = [floorAt(jamb), floorAt(end), ...profile?.filter(([u]) => u >= Math.min(jamb, end) && u <= Math.max(jamb, end)).map(([, height]) => height) ?? []]
                  const highestFloor = Math.max(...floors)
                  const lowestFloor = Math.min(...floors)
                  const lowerBand = baseboard - (wall.baseboardCapHeight ?? baseboardCapHeight)
                  // Under a floor standing higher than the wall’s foot, the jamb runs on bare, like over the baseboard.
                  if (y >= highestFloor + baseboard || y < lowestFloor) {
                    depth = wallFace
                  } else if (y >= lowestFloor + lowerBand && y < highestFloor + baseboard) {
                    depth = 0.25
                  } else {
                    depth = 0.2
                  }
                }
                const direction = new Vector3(side, side * (wall.slope ?? 0), 0)
                direction.normalize()
                const ray = new Raycaster(new Vector3(hole.u, y + (wall.slope ?? 0) * hole.u, z), direction, 0, hole.width / 2 + clear)
                const hits = ray.intersectObjects(meshes)
                expect(hits.length).toBe(z < depth ? 1 : 0)
                if (hits.length === 0) {
                  continue
                }
                if (hole.casing === false && wall.baseboardProfile && hits[0].distance > hole.width / 2 + 1e-5) {
                  // The rising baseboard can enter the ray beyond the jamb, where its top meets the ray's height.
                  expect(hits[0].distance).toBeLessThanOrEqual(hole.width / 2 + clear + 1e-5)
                  continue
                }
                if (hole.profile === 'round') {
                  // across a round opening, as far as its circle reaches at that height
                  const {radius, center} = openingCircle(hole)
                  expect(Math.abs(hits[0].distance - Math.sqrt(radius ** 2 - (y - center) ** 2))).toBeLessThan(0.002)
                  continue
                }
                const {radius, center} = openingArc(hole)
                if (hole.profile === 'arch' && y > openingTop(hole, hole.u + hole.width / 2 - 1e-9)) {
                  // Wider arches start curving lower; their reveal is not a vertical jamb.
                  const reach = Math.sqrt(radius ** 2 - (y - center) ** 2)
                  // The chords the arch is cut into keep within a millimeter of it, which is further along a level ray the flatter the arch runs there.
                  expect(Math.abs(hits[0].distance - reach)).toBeLessThan(0.0011 * radius / reach)
                } else {
                  expect(hits[0].distance).toBeCloseTo(hole.width / 2 * Math.hypot(1, wall.slope ?? 0), 5)
                }
              }
            }
          }
        }
      } finally {
        material.dispose()
        geometry.dispose()
      }
    })
  }
  const rakingWalls = walls.filter(wall => wall.slope && wall.trimStyle !== 'none' && wall.cornice !== false)
  test('there are raking cornices to check', () => {
    expect(rakingWalls.length).toBeGreaterThanOrEqual(4)
  })
  for (const wall of rakingWalls) {
    test(`${wall.id}: raking cornice bands end plumb and flush with the wall, keeping the level profile`, () => {
      const geometry = createArchitectureGeometry(wall)
      const level = createArchitectureGeometry({
        ...wall,
        slope: 0,
      })
      try {
        expect(geometry.cornice).toHaveLength(2)
        for (const [i, part] of geometry.cornice.entries()) {
          const box = part.boundingBox!
          const levelBox = level.cornice[i].boundingBox!
          // No end may overshoot into a doorway reveal or stop short of the adjoining landing cornice.
          expect(box.min.x).toBeCloseTo(-wall.width / 2, 6)
          expect(box.max.x).toBeCloseTo(wall.width / 2, 6)
          expect(box.min.z).toBeCloseTo(levelBox.min.z, 6)
          expect(box.max.z).toBeCloseTo(levelBox.max.z, 6)
          const positions = part.getAttribute('position')
          const normals = part.getAttribute('normal')
          for (const end of [-1, 1]) {
            const u = end * wall.width / 2
            const heights: Array<number> = []
            for (let vertex = 0; vertex < positions.count; vertex++) {
              if (Math.abs(positions.getX(vertex) - u) < 1e-6) {
                heights.push(positions.getY(vertex) - u * wall.slope!)
              }
            }
            // Every vertex at the wall end lies in one vertical plane, with the level band’s exact section.
            expect(Math.min(...heights)).toBeCloseTo(levelBox.min.y, 6)
            expect(heights.length).toBeGreaterThan(0)
            expect(Math.max(...heights)).toBeCloseTo(levelBox.max.y, 6)
          }
          for (let vertex = 0; vertex < normals.count; vertex++) {
            expect(Math.hypot(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex))).toBeCloseTo(1, 5)
          }
          // Sheared boxes keep their volume: section height × depth × run, up to the triangulation’s rounding on a long slope.
          expect(computeMeshVolume(part)).toBeCloseTo(computeMeshVolume(level.cornice[i]), 5)
        }
      } finally {
        level.dispose()
        geometry.dispose()
      }
    })
  }
  test('placement rays hit the solid arch shoulders, not the opening beneath them', () => {
    const wall = walls.find(candidate => candidate.id === 'lobby-east')!
    const hole = wall.holes![0]
    expect(openingTop(hole, hole.u)).toBeCloseTo(3.8)
    expect(openingTop(hole, hole.u + 1.2)).toBeLessThan(3.2)
    expect(galleryPlacement.findPlacement([5, 3.5, wall.center[2] + hole.u + 1.2], [1, 0, 0], 0, 0, [])?.wallId).toBe(wall.id)
    expect(galleryPlacement.findPlacement([5, 3.5, wall.center[2] + hole.u], [1, 0, 0], 0, 0, [])).toMatchObject({
      wallId: 'banquet-east',
      inReach: false,
      valid: false,
    })
  })
  test('supports multiple independent openings without leaving a bottom sill', () => {
    const wall = {
      ...walls[0],
      holes: [
        {
          u: -3,
          width: 2,
          height: 3.5,
          profile: 'arch' as const,
        },
        {
          u: 3,
          width: 2.5,
          height: 3.6,
          profile: 'rectangle' as const,
        },
      ],
    }
    const geometry = createArchitectureGeometry(wall)
    const material = new MeshBasicMaterial({side: DoubleSide})
    try {
      const meshes = [geometry.surface, ...geometry.trim].map(partGeometry => new Mesh(partGeometry, material))
      for (const hole of wall.holes) {
        for (const y of [0.001, 1.62, 3.4]) {
          const openingRay = new Raycaster(new Vector3(hole.u, y, 1), new Vector3(0, 0, -1), 0, 2)
          expect(openingRay.intersectObjects(meshes)).toHaveLength(0)
        }
      }
      const solidWallRay = new Raycaster(new Vector3(0, 1.62, 1), new Vector3(0, 0, -1), 0, 2)
      expect(solidWallRay.intersectObjects(meshes).length).toBeGreaterThan(0)
    } finally {
      material.dispose()
      geometry.dispose()
    }
  })
  test('an opening’s arch is cut into as few chords as keep within a millimeter of it, its casing’s too', () => {
    const arched = walls.flatMap(wall => (wall.holes ?? []).filter(hole => hole.profile !== 'rectangle'))
    expect(arched.length).toBeGreaterThan(30)
    /** how far a chord stands off the middle of its piece of the arc, with as many chords as there are, `padding` further out round the opening */
    const sagitta = (hole: WallOpening, padding: number, chords: number) => {
      const {radius} = hole.profile === 'round' ? openingCircle(hole) : openingArc(hole)
      const points = openingShape(hole, padding, hole.bottom ?? 0).getPoints(chords / 2)
      // the arc’s own points lie its radius from its middle; a round opening’s shape is nothing else
      const onArc = points.filter(point => Math.abs(Math.hypot(point.x - hole.u, point.y - (hole.profile === 'round' ? openingCircle(hole) : openingArc(hole)).center) - radius - padding) < 1e-9)
      const span = 2 * Math.asin(Math.min(1, onArc[0].distanceTo(onArc[1]) / 2 / (radius + padding)))
      return (radius + padding) * (1 - Math.cos(span / 2))
    }
    for (const hole of arched) {
      for (const padding of [0, wallOpeningTrim]) {
        const chords = openingSegments(hole, padding) * 2
        expect(sagitta(hole, padding, chords)).toBeLessThanOrEqual(0.001)
        // Two chords fewer, as a shape cuts an arc into an even number, would stand off it further, give or take the rounding of the rule.
        if (chords > 8) {
          expect(sagitta(hole, padding, chords - 2)).toBeGreaterThan(0.00099)
        }
      }
    }
    // A half round as wide as the arches between the Lobby and its neighbors takes 42 chords, a rectangle none.
    const hole: WallOpening = {
      u: 0,
      width: 2.8,
      height: 3.8,
      profile: 'arch',
    }
    expect(openingSegments(hole)).toBe(21)
    expect(openingSegments({
      ...hole,
      profile: 'rectangle',
    })).toBe(1)
  })
  for (const id of ['lobby-east', 'sienna-south', 'oculus-north']) {
    test(`${id}: the outlines of its arches follow the edge the wall is cut along point by point, for whatever is lofted on from there`, () => {
      const wall = walls.find(candidate => candidate.id === id)!
      // Cut flat, as a curved wall bends after it is cut, and whatever lines its openings with it.
      const geometry = createArchitectureGeometry({
        ...wall,
        curveRadius: undefined,
      })
      try {
        const positions = geometry.surface.getAttribute('position')
        // the corners of the wall’s cut in its center plane
        const back = Array.from({length: positions.count}, (_, vertex) => new Vector3(positions.getX(vertex), positions.getY(vertex), positions.getZ(vertex))).filter(({z}) => Math.abs(z) < 1e-6)
        const arches = wall.holes!.filter(candidate => candidate.profile === 'arch')
        expect(arches.length).toBeGreaterThan(0)
        for (const hole of arches) {
          const outline = openingOutline(hole)
          const [, , ...head] = outline
          expect(head).toHaveLength(openingSegments(hole) * 2 + 1)
          // As many round a wider back it is lofted to.
          expect(openingOutline({
            ...hole,
            width: hole.width + 0.6,
          }, head.length - 1)).toHaveLength(outline.length)
          for (const point of head) {
            expect(back.some(corner => Math.hypot(corner.x - point.x, corner.y - point.y) < 1e-5)).toBe(true)
          }
          // Nothing of the wall reaches in past the outline’s chords, nor do they leave any of it out: its corners over the opening’s spring lie on them or outside the arc.
          const {radius, center} = openingArc(hole)
          const spring = head[0].y
          for (const corner of back) {
            const out = Math.hypot(corner.x - hole.u, corner.y - center)
            if (corner.y < spring + 1e-6 || out > radius + 1e-6 || Math.abs(corner.x - hole.u) > hole.width / 2) {
              continue
            }
            const onChord = head.slice(1).some((to, chord) => {
              const from = head[chord]
              const along = clamp(((corner.x - from.x) * (to.x - from.x) + (corner.y - from.y) * (to.y - from.y)) / from.distanceToSquared(to), 0, 1)
              return Math.hypot(lerp(from.x, to.x, along) - corner.x, lerp(from.y, to.y, along) - corner.y) < 1e-5
            })
            expect(onChord).toBe(true)
          }
        }
      } finally {
        geometry.dispose()
      }
    })
  }
  test('trim and cornices draw nothing of their backs on the plaster, which their colliders keep', () => {
    let hidden = 0
    for (const wall of walls) {
      // Cut flat, as a curved wall’s parts lose their backs before they bend.
      const geometry = createArchitectureGeometry({
        ...wall,
        curveRadius: undefined,
      })
      try {
        for (const part of geometry.trim) {
          const counts = backs(part)
          expect(counts.hiddenElsewhere).toBe(0)
          // Every opening is cut out of the trim, so the plaster covers all of its back.
          expect(counts.drawn).toBe(0)
          expect(counts.hidden).toBeGreaterThan(0)
          hidden += counts.hidden
          // The collider is the whole solid, back included.
          const [vertices, indices] = colliderGeometry(part)
          expect(Array.from({length: indices.length / 3}, (_, triangle) => [0, 1, 2].every(corner => Math.abs(vertices[indices[triangle * 3 + corner] * 3 + 2] - wallFace) < 1e-6)).some(Boolean)).toBe(true)
        }
        for (const part of geometry.cornice) {
          const counts = backs(part)
          expect(counts.hiddenElsewhere).toBe(0)
          // Only over a cased opening it runs across does a cornice keep its back in sight.
          expect(counts.drawn === 0 || wall.holes!.some(hole => hole.casing !== false)).toBe(true)
          hidden += counts.hidden
        }
      } finally {
        geometry.dispose()
      }
    }
    expect(hidden).toBeGreaterThan(5000)
  })
  test('a cornice running across a cased opening keeps its back there, which shows from behind', () => {
    const wall: Wall = {
      id: 'tall-door',
      room: 'salon',
      center: [0, 0, 0],
      rotation: 0,
      width: 6,
      height: 3,
      holes: [{
        u: 0,
        width: 1.5,
        height: 2.9,
        profile: 'rectangle',
      }],
    }
    const cased = createArchitectureGeometry(wall)
    const bare = createArchitectureGeometry({
      ...wall,
      holes: wall.holes!.map(hole => ({
        ...hole,
        casing: false,
      })),
    })
    const curved = createArchitectureGeometry({
      ...wall,
      holes: [],
      curveRadius: 8,
    })
    try {
      expect(cased.cornice).toHaveLength(2)
      for (const band of cased.cornice) {
        // Each band is a single box, whose back lies across the doorway.
        expect(backs(band)).toEqual({
          drawn: 2,
          hidden: 0,
          hiddenElsewhere: 0,
        })
        expect(band.drawRange.count).toBe(Infinity)
      }
      for (const band of bare.cornice) {
        const counts = backs(band)
        expect(counts.drawn).toBe(0)
        expect(counts.hidden).toBeGreaterThan(0)
      }
      // A curved wall’s parts bend after their backs are told, facet by facet.
      for (const part of Iterator.concat(curved.cornice, curved.trim)) {
        const triangles = part.index!.count / 3
        expect(part.drawRange.count / 3).toBeLessThan(triangles)
        expect(part.drawRange.count / 3).toBeGreaterThan(triangles / 2)
      }
    } finally {
      cased.dispose()
      bare.dispose()
      curved.dispose()
    }
  })
})
