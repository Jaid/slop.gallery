import type FrameProfile from '../lib/FrameProfile.ts'

import {place} from '../lib/frameGeometry.ts'
import {curled, sheet, smoothPath, tube} from '../lib/ornaments.ts'

/** A stamp of gilt composition over the cove: a fluted shield between two C-scrolls. On the rail it is a horizontal oval; over the miter it points out on the diagonal, with a scroll curling away along each rail. */
export default function cartouche(profile: FrameProfile, reach: number, corner: boolean, detail: number) {
  const rest = (x: number, y: number) => profile.heightAt(reach + (corner ? Math.max(x, y) : y))
  // Stay below the torus. The curls grow from the foot of the shield, across the cove and back into themselves, leaving an eye of exposed gold in each.
  const path = curled(smoothPath([[0, -0.01], [-0.02, -0.009], [-0.045, 0.001], [-0.064, -0.002], [-0.076, -0.016]], 3 * detail), 0.012, 1.08, 16 * detail, 0.22)
  const scroll = tube(path, t => 0.0065 * Math.sin(Math.PI * t) ** 0.85, rest, {
    sides: 4 * detail,
    kind: 1,
  })
  const crown = profile.front
  const around = 40 * detail
  const rings = 5 * detail
  const shield = sheet(around, rings + 1, (column, row) => {
    const angle = 2 * Math.PI * column / around
    const r = Math.min(row / rings, 1)
    const petal = 0.5 + 0.5 * Math.cos(8 * angle)
    const rim = r * (0.93 + 0.07 * petal)
    const x = Math.cos(angle) * rim * (corner ? 0.022 : 0.03)
    const y = Math.sin(angle) * rim * (corner ? 0.038 : 0.023)
    const offset = reach + (corner ? (Math.abs(x) + y) * Math.SQRT1_2 : y)
    const ground = profile.heightAt(offset)
    if (row > rings) {
      return [x, y, ground - 0.004]
    }
    // The applied shield bridges the hollow instead of taking a hard crease off the miter beneath it. Its rim lands on the moulding, even on the far side of the torus.
    const roof = crown + Math.min(0, (y - 0.012) * 0.65)
    const pad = Math.max(0, roof - ground) * (1 - r ** 4)
    const crest = 0.008 * (1 - r * r) + 0.004 * petal * Math.sin(Math.PI * r) ** 2 + 0.0025 * Math.exp(-32 * r * r)
    return [x, y, ground + pad + crest + 0.0007]
  }, {
    kind: 2,
    pole: true,
    wrap: true,
  })
  const position = [0, 0, 0] as const
  // Reflect the second curl through the miter at a corner or the midline on a rail.
  const scrolls = place(scroll, [{position}, {
    position,
    angle: corner ? Math.PI / 2 : Math.PI,
    scale: [1, -1, 1],
  }])
  return [corner ? shield.rotateZ(-Math.PI / 4) : shield, scrolls]
}
