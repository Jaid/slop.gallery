import type Batch from './Batch.ts'
import type {Flank} from './layout.ts'
import type {Color} from 'three/webgpu'

import {stairHandrailBend, stairHandrailEase} from '#src/lib/gallery/stairs/StairHandrailGeometry.ts'

import {range} from './Batch.ts'
import {flanks, lower, upper} from './layout.ts'

/** Swept around the center of the original colliders, including their two eased changes of pitch. */
export default function handrail(grip: Batch, metal: Batch, {width, height, light, tone = 1}: {
  height: number
  light?: {
    batch: Batch
    color: Color
  }
  tone?: number
  width: number
}) {
  const angles = range(16, 2 * Math.PI).slice(0, -1)
  for (const wall of flanks) {
    // Ease in meters along the rail, not along its slightly tighter or wider wall.
    const arcScale = 1 + (wall.inner ? 0.22 : -0.22) / wall.radius
    const y = (s: number) => wall.grade(s) + 1 - upper.grade * stairHandrailEase(s <= 0 ? s : s * arcScale) + lower.grade * stairHandrailEase((s - wall.arc) * (s < wall.arc ? arcScale : 1))
    const arc = range(wall.inner ? 42 : 62, wall.arc)
    const ease = range(6, stairHandrailBend).slice(1)
    const path = [wall.start + 0.036, ...ease.toReversed().map(d => -d), ...arc, ...ease.map(d => wall.arc + d), wall.end - 0.036]
    const section = (a: number, s: number, scale: number) => wall.point(s, 0.22 + width * scale * Math.cos(a), y(s) + height * scale * Math.sin(a))
    const surface = (a: number, s: number) => ({
      point: section(a, s, 1),
      grain: [s, width * Math.sin(a) * 1.5] as const,
      tone,
    })
    // Leave out the two flanks of the luminous core, so nothing shines through the shell or lies over it.
    if (light) {
      for (const half of [0, Math.PI]) {
        grip.patch(angles.slice(1, 8).map(a => a + half), path, surface, {flip: !wall.inner})
        light.batch.patch([-1, 0, 1], path, (u, s) => ({
          point: section(half + u * Math.PI / 8, s, 1),
          tone: light.color.clone().multiplyScalar(u === 0 ? 1 : 0.28),
        }), {flip: !wall.inner})
      }
    } else {
      grip.patch(angles, path, surface, {
        loop: true,
        flip: !wall.inner,
      })
    }
    for (const fromStart of [false, true]) {
      const cap = [[0.036, 1], [0.03, 1.12], [0.014, 1.12], [0, 0.86], [0, 0]]
      metal.patch(angles, cap, (a, [offset, scale]) => ({point: section(a, fromStart ? wall.start + offset : wall.end - offset, scale)}), {
        loop: true,
        flip: wall.inner === fromStart,
      })
    }
    // Support either side of the bend and at most 1.65 m apart in between.
    const posts = (from: number, to: number) => {
      for (const distance of range(Math.ceil((to - from) / 1.65), to - from).slice(0, -1)) {
        const s = from + distance
        bracket(metal, wall, s, y(s))
      }
    }
    posts(wall.start + 0.16, 0)
    posts(0, wall.arc)
    posts(wall.arc, wall.end - 0.16)
    bracket(metal, wall, wall.end - 0.16, y(wall.end - 0.16))
  }
}

/** A turned wall rose and a swan neck ending inside the grip. */
function bracket(metal: Batch, wall: Flank, s: number, y: number) {
  // depth, drop, radius and turn from horizontal in degrees
  const rings = [[0.102, 0.116, 0.059, 0], [0.116, 0.116, 0.059, 0], [0.127, 0.116, 0.019, 0], [0.182, 0.116, 0.013, 0], [0.21, 0.104, 0.013, 45], [0.22, 0.078, 0.013, 90], [0.22, 0.052, 0.013, 90], [0.22, 0.01, 0.024, 90]]
  metal.patch(range(12, Math.PI * 2).slice(0, -1), rings, (a, [depth, drop, r, turn]) => {
    const t = turn * Math.PI / 180
    const across = Math.sin(a) * r
    return {point: wall.point(s + r * Math.cos(a), depth - across * Math.sin(t), y - drop + across * Math.cos(t))}
  }, {
    loop: true,
    flip: wall.inner,
  })
}
