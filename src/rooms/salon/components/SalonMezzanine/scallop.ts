import type {BufferGeometry} from 'three/webgpu'

import {lerp} from 'math'
import {ExtrudeGeometry, Shape, Vector2} from 'three/webgpu'

import {guardPanel} from '#src/lib/gallery/railings/panelGuard.ts'
import {mergeParts} from '#src/lib/geometry.ts'

/** how far the shell opens to either side of upright */
const spread = 82 * Math.PI / 180
const ribs = 11
/** how high its hinge stands over the lower rail, whose top it rests on */
const hinge = 0.06
/** the half axes of the ellipse its ribs end on, broad enough to fill a panel */
const reach = [0.69, guardPanel - hinge - 0.05] as const
/** how far every lobe of the rim swells out between two ribs */
const swell = 0.035
const thickness = 0.024
const lobeSegments = 6
/** An openwork scallop in cast metal after the shells in the dome: ribs fanning out of a hinge with two ears to a lobed rim, echoed halfway by a smaller one. Drawn in the xy plane with its foot at the origin. */
export default function scallop() {
  const parts: Array<BufferGeometry> = [rim(1, 0.026), rim(0.52, 0.016)]
  for (let rib = 0; rib < ribs; rib++) {
    const tip = ribEnd(rib, 1)
    const root = ribEnd(rib, 0.1)
    const across = tip.clone().sub(root).normalize()
    across.set(-across.y, across.x)
    // Each rib widens outward like the flutes of a shell.
    const corner = (at: Vector2, half: number) => at.clone().addScaledVector(across, half)
    parts.push(cast(new Shape([corner(root, -0.005), corner(tip, -0.0095), corner(tip, 0.0095), corner(root, 0.005)])))
  }
  const ears = new Shape
  ears.moveTo(-0.13, 0)
  ears.lineTo(0.13, 0)
  ears.lineTo(0.19, hinge)
  ears.lineTo(0.08, hinge + 0.025)
  ears.absarc(0, hinge, 0.084, 0.3, Math.PI - 0.3, false)
  ears.lineTo(-0.19, hinge)
  ears.closePath()
  parts.push(cast(ears))
  return mergeParts(parts)
}
/** The ends of the ribs, `share` of the way out from the hinge. */
function ribEnd(rib: number, share: number) {
  const angle = lerp(-spread, spread, rib / (ribs - 1))
  const radius = share / Math.hypot(Math.sin(angle) / reach[0], Math.cos(angle) / reach[1])
  return new Vector2(Math.sin(angle) * radius, hinge + Math.cos(angle) * radius)
}
function cast(shape: Shape): BufferGeometry {
  const casting = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 8,
  })
  return casting.translate(0, 0, -thickness / 2)
}
/** A scalloped band from rib to rib, `share` of the way out, `width` wide. */
function rim(share: number, width: number) {
  const middle = new Vector2(0, hinge)
  const points: Array<Vector2> = []
  for (let rib = 1; rib < ribs; rib++) {
    const [from, to] = [ribEnd(rib - 1, share), ribEnd(rib, share)]
    for (let step = rib === 1 ? 0 : 1; step <= lobeSegments; step++) {
      const along = step / lobeSegments
      const point = from.clone().lerp(to, along)
      const outward = point.clone().sub(middle).normalize()
      points.push(point.addScaledVector(outward, swell * share * Math.sin(Math.PI * along)))
    }
  }
  const offset = (distance: number) => points.map(point => point.clone().addScaledVector(point.clone().sub(middle).normalize(), distance))
  return cast(new Shape([...offset(width / 2), ...offset(-width / 2).toReversed()]))
}
