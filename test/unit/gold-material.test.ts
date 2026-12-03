import {describe, expect, test} from 'bun:test'

import StudioEnvironment from 'knot-materials/StudioEnvironment.ts'
import {MeshPhysicalNodeMaterial, Vector3} from 'three/webgpu'

import {moonfallCrater} from '../../src/lib/gallery/moonfall/config.ts'
import {fenceShape} from '../../src/lib/gallery/moonfall/fence.ts'
import {moonfallRope} from '../../src/lib/gallery/moonfall/palette.ts'
import RopeRing from '../../src/lib/gallery/railings/RopeRing.ts'
import {finial, stanchionHeight} from '../../src/lib/gallery/railings/stanchion.ts'
import StanchionRingGeometry, {stanchionProfile} from '../../src/lib/gallery/railings/StanchionRingGeometry.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import gold from '../../src/lib/materials/gold.ts'
import GoldMaterial, {goldReflectance} from '../../src/lib/materials/GoldMaterial.ts'
import VelvetRopeMaterial from '../../src/lib/materials/VelvetRopeMaterial.ts'

describe('gold', () => {
  test('is a lacquered, fully metallic and procedurally varied physical material', () => {
    const material = new GoldMaterial
    try {
      expect(material).toBeInstanceOf(MeshPhysicalNodeMaterial)
      expect(material.metalness).toBe(1)
      expect(material.clearcoat).toBeGreaterThan(0)
      expect(material.colorNode).not.toBeNull()
      expect(material.roughnessNode).not.toBeNull()
      expect(material.clearcoatRoughnessNode).not.toBeNull()
      expect(material.envMap).toBeNull()
    } finally {
      material.dispose()
    }
  })
  test('reflects warm gold: strongest in red, weakest in blue', () => {
    const [red, green, blue] = goldReflectance
    expect(red).toBeLessThanOrEqual(1)
    expect(blue).toBeGreaterThanOrEqual(0)
    expect(green).toBeLessThan(red)
    expect(blue).toBeLessThan(green)
  })
  test('the gallery shares one instance that mirrors its own studio', () => {
    expect(gold).toBeInstanceOf(GoldMaterial)
    expect(gold.envMap).toBeInstanceOf(StudioEnvironment)
    expect(gold.envMapIntensity).toBeGreaterThan(0)
  })
})
describe('the stanchion barrier', () => {
  test('its rope is braided garnet velvet', () => {
    const velvet = new VelvetRopeMaterial(moonfallRope(0))
    try {
      expect(velvet).toBeInstanceOf(MeshPhysicalNodeMaterial)
      expect(velvet.metalness).toBe(0)
      expect(velvet.roughness).toBeGreaterThan(0.8)
      expect(velvet.sheen).toBeGreaterThan(0)
      expect(velvet.colorNode).not.toBeNull()
      expect(velvet.sheenNode).not.toBeNull()
      expect(velvet.normalNode).not.toBeNull()
    } finally {
      velvet.dispose()
    }
  })
  test('finely turned posts for polished metal, with coarse stand-ins of the same size for collision', () => {
    // the most posts the seed can draw
    const fence = new StanchionRingGeometry(moonfallCrater.fenceRadius, moonfallCrater.fencePosts[1], fenceShape(moonfallCrater.fencePosts[1]))
    try {
      const posts = triangleCount(fence.posts)
      const collision = triangleCount(fence.postCollision)
      expect(collision).toBeLessThan(posts / 2)
      expect(posts).toBeLessThan(80_000)
      expect(collision).toBeLessThan(20_000)
      for (const part of [fence.posts, fence.postCollision, fence.rope]) {
        expect(part.index).not.toBeNull()
        for (const attribute of Object.values(part.attributes)) {
          expect([...attribute.array].every(Number.isFinite)).toBe(true)
        }
      }
      const normals = fence.posts.getAttribute('normal')
      const normal = new Vector3
      for (let i = 0; i < normals.count; i++) {
        expect(normal.fromBufferAttribute(normals, i).length()).toBeCloseTo(1, 4)
      }
      fence.posts.computeBoundingBox()
      fence.postCollision.computeBoundingBox()
      const render = fence.posts.boundingBox!
      const stand = fence.postCollision.boundingBox!
      for (const axis of ['x', 'y', 'z'] as const) {
        expect(Math.abs(render.min[axis] - stand.min[axis])).toBeLessThan(0.02)
        expect(Math.abs(render.max[axis] - stand.max[axis])).toBeLessThan(0.02)
      }
      // Braid repeats run past one turn by arc length, then return to 0 at the seam.
      const ropeUv = fence.rope.getAttribute('uv')
      const braidU = ropeUv.array.filter((_, i) => i % 2 === 0)
      expect(ropeUv.getX(0)).toBe(0)
      expect(Math.max(...braidU)).toBeGreaterThan(100)
      // Every post stands on the floor with its finial at rope height.
      const size = render.getSize(new Vector3)
      expect(render.min.y).toBeCloseTo(0, 6)
      expect(size.y).toBeCloseTo(stanchionHeight, 4)
      fence.rope.computeBoundingBox()
      expect(fence.rope.boundingBox!.max.y).toBeLessThan(render.max.y)
    } finally {
      fence.dispose()
    }
  })
  test('a post stands open only where its ball, its collar or the floor shuts it', () => {
    const count = 3
    const sag = 0.3
    const fence = new StanchionRingGeometry(4, count, {sag})
    try {
      const path = new RopeRing(4, count, sag, 0)
      const feet = Array.from({length: count}, (_, post) => path.getPoint(post / count))
      const positions = fence.posts.getAttribute('position')
      const index = fence.posts.index!
      const point = (vertex: number) => new Vector3(positions.getX(vertex), positions.getY(vertex), positions.getZ(vertex))
      const key = ({x, y, z}: Vector3) => [x, y, z].map(value => Math.round(value * 1e5)).join(':')
      // the edges only one triangle has, by where they lie, as seams in the texture part corners in the same place
      const edges = new Map<string, {
        count: number
        ends: [Vector3, Vector3]
      }>
      for (let corner = 0; corner < index.count; corner += 3) {
        const corners = [0, 1, 2].map(offset => point(index.getX(corner + offset)))
        for (const [from, to] of [[corners[0], corners[1]], [corners[1], corners[2]], [corners[2], corners[0]]]) {
          const edge = [key(from), key(to)].toSorted().join('/')
          const known = edges.get(edge) ?? {
            count: 0,
            ends: [from, to],
          }
          known.count++
          edges.set(edge, known)
        }
      }
      /** how far out the post’s profile reaches at the height, between its points */
      const profileRadius = (y: number) => {
        const below = stanchionProfile.findIndex(([, height]) => height <= y)
        const [[upperRadius, upperY], [lowerRadius, lowerY]] = [stanchionProfile[below - 1], stanchionProfile[below]]
        return lowerRadius + (upperRadius - lowerRadius) * (y - lowerY) / (upperY - lowerY)
      }
      const open = {
        ball: 0,
        collar: 0,
        foot: 0,
      }
      for (const {count: uses, ends} of edges.values()) {
        expect(uses).toBeLessThanOrEqual(2)
        if (uses === 2) {
          continue
        }
        const [kind, ...others] = ends.map(end => {
          const out = Math.min(...feet.map(foot => Math.hypot(end.x - foot.x, end.z - foot.z)))
          // the rim of the base on the floor
          if (Math.abs(end.y) < 1e-6) {
            return 'foot'
          }
          // the top of the collar, a millimeter or more within the ball
          if (Math.hypot(out, end.y - finial.y) < finial.radius - 0.001) {
            return 'collar'
          }
          // the end of the ball, half a centimeter or more within the collar’s bead
          expect(out).toBeLessThan(profileRadius(end.y) - 0.005)
          return 'ball'
        })
        expect(others).toEqual([kind])
        open[kind]++
      }
      // Each is a ring of 24 edges round every post.
      expect(open).toEqual({
        ball: 24 * count,
        collar: 24 * count,
        foot: 24 * count,
      })
      // Neither a lid on the floor nor the collar’s top within the ball nor the ball’s three lowest rings within the collar are left.
      expect(triangleCount(fence.posts)).toBe((1872 - 24 - 24 - 48 - 120) * count)
    } finally {
      fence.dispose()
    }
  })
})
