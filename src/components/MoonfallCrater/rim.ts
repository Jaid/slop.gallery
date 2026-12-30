import type CraterGeometry from '#src/lib/gallery/moonfall/CraterGeometry.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'

import {mulberry32} from 'math/random'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {moonfallCrater} from '#src/lib/gallery/moonfall/config.ts'
import {mergeParts} from '#src/lib/geometry.ts'

/**
 * Replace the last 64 cm of the top cap with buckled triangular flakes. The bed, sides and exact polygon meeting the terrain stay put. Even the outermost flake ends well short of the posts.
 * Players never get to it past the rope, but what they throw does.
 */
export function brokenRim(crater: CraterGeometry) {
  const {radius, rimSegments: count} = moonfallCrater
  const randomState = mulberry32.create(8154)
  const random = () => mulberry32.sample(randomState)
  const angle = 2 * Math.PI / count
  const point = (index: number, out: number, height: number): Vec3 => [Math.cos(index * angle) * (radius + out), height, Math.sin(index * angle) * (radius + out)]
  const lip = Array.from({length: count}, (_, i) => point(i, 0, 0))
  const level = Array.from({length: count}, (_, i) => point(i, 0.64, 0))
  const bed = crater.floor.clone()
  const {position, normal, uv} = bed.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    if (normal.getY(i) < 0.99 || Math.abs(Math.hypot(x, z) - radius) > 0.0001) {
      continue
    }
    const vertex = level[(Math.round(Math.atan2(z, x) / angle) + count) % count]
    position.setXYZ(i, ...vertex)
    uv.setXY(i, vertex[0], -vertex[2])
  }
  // Refine each rim chord threefold only between here and the hole. The inner side wears the actual crater material, in places as far as the second row of fragments.
  const torn = Array.from({length: count * 3}, (_, i) => point(i / 3 + random() * 0.09, 0.095 + random() * 0.068, random() ** 2 * 0.054))
  const heaved = Array.from({length: count * 3}, (_, i) => point(i / 3 + random() * 0.1, 0.25 + random() * 0.124, random() ** 3 * 0.034))
  const rubble: Array<number> = []
  const shards: Array<number> = []
  // Punch up individual triangular spalls. Every corner of the top stays over the original triangle, so the flanks meet the next piece exactly, without any floating rubble or intersecting surfaces.
  const spall = (a: Vec3, b: Vec3, c: Vec3) => {
    if (random() > 0.24) {
      shards.push(...a, ...b, ...c)
      return
    }
    const lift = 0.019 + random() ** 2 * 0.052
    const inset = (p: Vec3, q: Vec3, r: Vec3): Vec3 => {
      const u = 0.068 + random() * 0.17
      const at = (axis: number) => p[axis] * (1 - 2 * u) + (q[axis] + r[axis]) * u
      return [at(0), at(1) + lift * (0.25 + random()), at(2)]
    }
    const e = inset(a, b, c)
    const f = inset(b, c, a)
    const g = inset(c, a, b)
    const flank = (p: Vec3, q: Vec3, u: Vec3, v: Vec3) => rubble.push(...p, ...q, ...u, ...u, ...v, ...p)
    flank(a, b, f, e)
    flank(b, c, g, f)
    flank(c, a, e, g)
    shards.push(...e, ...f, ...g)
  }
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count
    const middle = i * 3 + 1
    rubble.push(...lip[i], ...lip[next], ...torn[middle])
    shards.push(...level[next], ...level[i], ...heaved[middle])
    for (let j = 0; j < 3; j++) {
      const a = i * 3 + j
      const b = (a + 1) % torn.length
      const anchor = j === 0 ? i : next
      rubble.push(...torn[b], ...torn[a], ...lip[anchor])
      spall(torn[a], torn[b], heaved[b])
      spall(heaved[b], heaved[a], torn[a])
      shards.push(...heaved[a], ...heaved[b], ...level[anchor])
    }
  }
  // Preserve the extrusion’s cap mapping and the bowl’s half-scale UVs in the new faces too.
  const floor = extend(bed, shards, 1, -1)
  const terrain = extend(crater.terrain.clone(), rubble, 0.5, 0.5)
  return {
    floor,
    terrain,
    dispose() {
      floor.dispose()
      terrain.dispose()
    },
  }
}

function extend(original: BufferGeometry, vertices: Array<number>, u: number, v: number) {
  const strip = new BufferGeometry
  strip.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  const uv: Array<number> = []
  for (let i = 0; i < vertices.length; i += 3) {
    uv.push(vertices[i] * u, vertices[i + 2] * v)
  }
  strip.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  strip.computeVertexNormals()
  return mergeParts([original, strip])
}
