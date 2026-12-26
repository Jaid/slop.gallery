import type {CarvedHull} from './Carving.ts'
import type {Face} from 'three/addons/math/ConvexHull.js'
import type {Vector3} from 'three/webgpu'

import {ConvexHull} from 'three/addons/math/ConvexHull.js'
import {Box3} from 'three/webgpu'

import {middle, samples} from './sections.ts'

/** a spot within a piece and the part of the piece it speaks for, in m³ */
type Probe = {
  spot: Vector3
  volume: number
}

/** how many probes there are between the middle of a piece and each of its faces */
const depth = 2
/** how far a point is out of a face, negative within the piece */
const beyond = ({constant, normal}: Face, point: Vector3) => normal.dot(point) - constant
/** Fans out from the middle of a piece to its faces, with a few probes in every wedge that each speak for as much of it. */
const survey = ({points, skin, volume}: CarvedHull) => {
  const hull = new ConvexHull
  hull.setFromPoints(points)
  const center = middle(points)
  const box = new Box3
  box.setFromPoints(points)
  const probes = hull.faces.flatMap(face => samples(depth, (i): Probe => ({
    spot: center.clone().lerp(face.midpoint, Math.cbrt((i + 0.5) / depth)),
    volume: -beyond(face, center) * face.area / 3 / depth,
  })))
  return {
    box,
    faces: hull.faces,
    probes: skin ? probes.filter(({spot}) => skin.holds(spot)) : probes,
    /** how much of its hull a piece fills with stone, which is never more than fits in */
    solidity: Math.min(1, volume / probes.reduce((sum, probe) => sum + probe.volume, 0)),
  }
}

/** How much stone each of the pieces bears, in m³. Where some run into each other, they split what they share. Otherwise it would count for each of them, and a sculpture would be too heavy where its forms crowd. */
export default function shareStone(hulls: ReadonlyArray<CarvedHull>) {
  const pieces = hulls.map(survey)
  return pieces.map(({box, probes, solidity}) => {
    const near = pieces.filter(piece => piece.box.intersectsBox(box))
    return probes.reduce((sum, {spot, volume}) => {
      const sharing = near.filter(piece => piece.box.containsPoint(spot) && piece.faces.every(face => beyond(face, spot) < 1e-6))
      return sum + volume * solidity / Math.max(1, sharing.length)
    }, 0)
  })
}
