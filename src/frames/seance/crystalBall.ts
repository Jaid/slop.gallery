import {sheet} from '../lib/ornaments.ts'

export const crystalRadius = 0.024
const lift = 0.008
export const crystalClearance = lift + crystalRadius * 2 // includes the frame’s original 4 mm of clearance in front
/** Its lower hemisphere sits in the stand, not on top of it. */
const center = lift + crystalRadius - 0.004
const plinth = [[0.016, -0.0005], [0.016, 0.0015], [0.014, 0.003], [0.009, 0.0038], [0.007, 0.0055]] as const
/** Angle up from the bottom of the ball. Each petal cups the glass higher at its tip. */
const seat = (angle: number) => 0.82 + 0.51 * (0.5 + 0.5 * Math.cos(angle * 8))

/** A globe seated in a fluted bronze cup on a turned foot. The eight scallops of the lip and the glass end at the very same latitude at each longitude. No cap or hidden hemisphere inside the metal. */
export default function crystalBall(detail: number) {
  const around = 32 * detail
  const rings = 14 * detail
  const glass = sheet(around, rings, (column, row) => {
    const angle = 2 * Math.PI * column / around
    const polar = (Math.PI - seat(angle)) * row / rings
    const radial = crystalRadius * Math.sin(polar)
    return [radial * Math.cos(angle), radial * Math.sin(angle), crystalRadius * Math.cos(polar)]
  }, {
    kind: 2,
    ownUv: false,
    pole: true,
    wrap: true,
  })
  // Use the sphere’s normal even on the cut edge. The thin glass highlight must not follow the chords or flatten where the bronze meets it.
  const points = glass.getAttribute('position')
  const normal = glass.getAttribute('normal')
  for (let i = 0; i < points.count; i++) {
    normal.setXYZ(i, points.getX(i) / crystalRadius, points.getY(i) / crystalRadius, points.getZ(i) / crystalRadius)
  }
  glass.translate(0, 0, center)
  const flutes = 5 * detail
  const stand = sheet(around, plinth.length + flutes + 1, (column, row) => {
    const angle = 2 * Math.PI * column / around
    let radial: number
    let z: number
    if (row < plinth.length) {
      [radial, z] = plinth[row]
    } else {
      const t = Math.min(1, (row - plinth.length) / flutes)
      const latitude = 0.32 + (seat(angle) - 0.32) * t
      // The outside rolls back in over the lip to meet the glass.
      const radius = row > plinth.length + flutes ? crystalRadius : crystalRadius + 0.0015 + 0.001 * t * Math.cos(angle * 8)
      radial = radius * Math.sin(latitude)
      z = center - radius * Math.cos(latitude)
    }
    return [radial * Math.cos(angle), radial * Math.sin(angle), z]
  }, {
    kind: 1,
    back: true,
    ownUv: false,
    wrap: true,
  })
  return {
    glass,
    stand,
  }
}
