import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, Vector3} from 'three/webgpu'

import PolylineTubeGeometry from './PolylineTubeGeometry.ts'

export type PanelGuardOptions = {
  /** whether the line runs on from its last point back to its first, rather than ending in a wall at both */
  closed?: boolean
  floorY: number
  /** how high the handrail stands over the floor */
  height: number
  /** the line of the rails in plan */
  line: ReadonlyArray<Point>
  /** the casting in every panel, drawn in the xy plane with its foot at the origin, {@link guardPanel} high. Stays the caller’s. */
  panel: BufferGeometry
}
type Point = readonly [x: number, z: number]

/** the height of the lower rail over the floor, and how much higher the upper one runs, between which the panels stand */
const foot = 0.14
export const guardPanel = 0.67
/** about how far apart the posts stand */
const spacing = 1.9

/**
 * The parts of a guard of cast panels along a level floor’s edge, to merge by finish: posts with a shoe at every turn and at every panel joint in between, two rails and a handrail with mitered turns, and a neck that ties each panel up to the handrail.
 */
export default function panelGuard({closed = false, floorY, height, line, panel}: PanelGuardOptions) {
  const corners = closed ? [...line, line[0]] : line
  // A closed rail starts and ends halfway along a run, where its ends meet flush without a miter.
  const [[firstX, firstZ], [secondX, secondZ]] = corners
  const middle: Point = [(firstX + secondX) / 2, (firstZ + secondZ) / 2]
  const path = closed ? [middle, ...corners.slice(1), middle] : corners
  const rail = (y: number, radius: number) => new PolylineTubeGeometry(path.map(([x, z]) => new Vector3(x, floorY + y, z)), radius, 10)
  const frame: Array<BufferGeometry> = [rail(foot, 0.031), rail(foot + guardPanel, 0.026)]
  const handrail: Array<BufferGeometry> = [rail(height, 0.049)]
  const panels: Array<BufferGeometry> = []
  for (let i = 1; i < corners.length; i++) {
    const [x0, z0] = corners[i - 1]
    const [x1, z1] = corners[i]
    const dx = x1 - x0
    const dz = z1 - z0
    const angle = Math.atan2(-dz, dx)
    const count = Math.max(1, Math.round(Math.hypot(dx, dz) / spacing))
    for (let j = 0; j < count; j++) {
      const x = x0 + dx * j / count
      const z = z0 + dz * j / count
      // The ends of an open line die into walls instead.
      if (closed || i > 1 || j > 0) {
        const post = new BoxGeometry(0.064, height, 0.064)
        const shoe = new BoxGeometry(0.135, 0.088, 0.135)
        const collar = new BoxGeometry(0.084, 0.046, 0.084)
        frame.push(post.translate(x, floorY + height / 2, z), shoe.translate(x, floorY + 0.044, z))
        handrail.push(collar.translate(x, floorY + 0.95, z))
      }
      const midX = x + dx / (2 * count)
      const midZ = z + dz / (2 * count)
      panels.push(panel.clone().rotateY(angle).translate(midX, floorY + foot, midZ))
      const neck = new BoxGeometry(0.028, height - foot - guardPanel, 0.028)
      frame.push(neck.translate(midX, floorY + (height + foot + guardPanel) / 2, midZ))
    }
  }
  return {
    frame,
    handrail,
    panels,
  }
}
