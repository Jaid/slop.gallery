import type {WallOpening} from '../placement/wallGeometry.ts'

import {Vector3} from 'three/webgpu'

import walls from '#src/rooms/vesper/walls.ts'

import {openingArc} from '../placement/wallGeometry.ts'
import {openingSegments} from './architecture.ts'
import {baseboardBandFront, corniceBands, openingCasingFronts, openingPlinth, wallFace, wallOpeningTrim} from './architectureDimensions.ts'
import TriangleSoup from './TriangleSoup.ts'

/** facets round half a bead, and how long its straight pieces are at most, as they swell with their distance at every end */
const [facets, stretch] = [6, 2]
/** the radius of the beads, and of the one just inside of an arch */
const [radius, reveal] = [0.008, 0.006]

/** The Vesper’s gilt beads, half round, as one mesh round the room’s middle: along the baseboards, on top of the dado, under the cornice and round both arches, set into their casings. */
export default function vesperBeads() {
  const soup = new TriangleSoup
  for (const {rotation, center: [x, , z], width, height, holes} of Object.values(walls)) {
    const [c, s] = [Math.round(Math.cos(rotation)), Math.round(Math.sin(rotation))]
    /** from along the wall, up and out of it to the room */
    const turned = (u: number, v: number, d: number) => new Vector3(c * u + s * d, v, c * d - s * u)
    const middle = new Vector3(x, 0, z)
    const door = holes && Object.values<WallOpening>(holes)[0]
    /** Adds one end of a piece round its half circle and joins it to the end before, unless it starts a bead. `add` places a vertex by its share of the radius across the bead and out of it. */
    const end = (starts: boolean, add: (across: number, out: number) => number) => {
      for (let i = 0; i <= facets; i++) {
        const angle = i / facets * Math.PI
        const vertex = add(Math.cos(angle), i === facets ? 0 : Math.sin(angle))
        if (!starts && i) {
          soup.quad(vertex - facets - 2, vertex - facets - 1, vertex, vertex - 1)
        }
      }
    }
    /** A level bead at height `y`, `front` off the wall’s middle, mitered into the corners and cut at the plinth or casing of a doorway. */
    const level = (y: number, front: number, size = radius) => {
      const split = door && y < door.height ? door : undefined
      const inset = y < openingPlinth.height ? (wallOpeningTrim + openingPlinth.width) / 2 : wallOpeningTrim
      const cut = split && split.width / 2 + inset
      const runs = split ? [[-width / 2, split.u - cut!], [split.u + cut!, width / 2]] : [[-width / 2, width / 2]]
      for (const [from, to] of runs) {
        const pieces = Math.ceil((to - from) / stretch)
        for (let piece = 0; piece <= pieces; piece++) {
          end(!piece, (across, out) => {
            const depth = front + out * size * 0.8
            const miter = (at: number) => (Math.abs(at) === width / 2 ? at - Math.sign(at) * depth : at)
            const u = from + (to - from) * piece / pieces
            return soup.add(turned(miter(u), y + across * size, depth).add(middle), turned(0, across, out), [u, y])
          })
        }
      }
    }
    level(0.185, baseboardBandFront)
    level(0.892, wallFace, 0.011)
    level(height - corniceBands[0].drop, corniceBands[0].front, 0.009)
    if (!door) {
      continue
    }
    const arc = openingArc(door)
    const steps = openingSegments(door) * 2
    const casing = openingCasingFronts.classic
    // Two set into the front of the casing and one just inside of the arch, which runs on down the reveal.
    for (const setback of [0.029, 0.144, 0]) {
      for (let i = -1; i <= steps + 1; i++) {
        const angle = Math.min(steps, Math.max(i, 0)) * Math.PI / steps
        const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
        end(i < 0, (across, out) => {
          const distance = arc.radius + (setback ? setback + across * radius : -out * reveal)
          const depth = casing + (setback ? out * radius * 0.74 : across * reveal - 0.024)
          const y = i < 0 || i > steps ? (setback ? openingPlinth.height : 0) : arc.center + dy * distance
          const [sideways, forward] = setback ? [across, out] : [-out, across]
          return soup.add(turned(door.u + dx * distance, y, depth).add(middle), turned(dx * sideways, dy * sideways, forward), [angle, across])
        })
      }
    }
  }
  return soup.toGeometry()
}
