import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'

import {hallwayFloors, hallwayLights, hallwayOrigin, hallwayStairs} from '#src/lib/gallery/hallway.ts'
import walls from '#src/rooms/hallway/walls.ts'

export type Plan = {
  /** Open end looking out into the taller hall, needing a fascia. */
  doorway?: Panel
  runs: Array<Run>
  walls: Array<Wall>
}

export type Run = {
  id?: keyof typeof hallwayFloors
  /** Point of suspension at wall-top height, directly over the light source. */
  lamp?: Vec3
  panel: Panel
}

function rake(flight: StairFlight): Run {
  const {start, end, axis, width, length, headroom, slope} = flight
  const across = axis === 0
  const slant = Math.hypot(length, start[1] - end[1])
  const x = Math.min(start[0], end[0]) - (across ? 0 : width / 2)
  const z = Math.min(start[2], end[2]) - (across ? width / 2 : 0)
  const y = headroom + (slope < 0 ? start[1] : end[1])
  const panel = new Panel(across ? slant : width, across ? width : slant, (u, v, drop) => {
    const along = (across ? u : v) * length / slant
    return [x + (across ? along : u), y + along * slope - drop, z + (across ? v : along)]
  })
  return {panel}
}

/** A piece of soffit. Measure along the surface, even on a rake, but drop vertically from the wall tops so a section always meets its level neighbor exactly. */
export class Panel {
  constructor(readonly width: number, readonly depth: number, readonly point: (u: number, v: number, drop: number) => Vec3) {}

  cut(x: number, z: number, width: number, depth: number) {
    return new Panel(width, depth, (u, v, drop) => this.point(x + u, z + v, drop))
  }

  divide(columns: number, rows: number) {
    const w = this.width / columns
    const d = this.depth / rows
    return Array.from({length: columns * rows}, (_, i) => this.cut(w * (i % columns), d * Math.floor(i / columns), w, d))
  }

  inset(distance: number) {
    return this.cut(distance, distance, this.width - 2 * distance, this.depth - 2 * distance)
  }
}

const [ox, oy, oz] = hallwayOrigin
const {solar, ...upperFlights} = hallwayStairs
const {headroom} = solar

/** Wall paths run with the room on their right. A return at a reentrant corner is level even when the wall leading up to it rakes. */
export type Wall = {
  end: Vec3
  start: Vec3
}

/** The solar flight’s ceiling and that of everything from its landing on. They don’t join, as the wall round the arch stands between them, but share a corner, round which the cap of the flight’s east wall would otherwise turn into the passage behind the dome. */
export const plans = (): Array<Plan> => [solarPlan(), upperPlan()]

/** The solar flight has a doorway as high as its walls at the foot, and meets the back of the papered arch at its head. */
function solarPlan(): Plan {
  const run = rake(solar)
  const {point, width, depth} = run.panel
  return {
    doorway: run.panel,
    runs: [run],
    walls: [
      {
        start: point(width, 0, 0),
        end: point(width, depth, 0),
      },
      {
        start: point(0, depth, 0),
        end: point(0, 0, 0),
      },
    ],
  }
}
function upperPlan(): Plan {
  const edges = Object.entries(walls).filter(([id]) => !id.startsWith(`stairs_${solar.id}_`)).map(([, {center, rotation, width, height, slope = 0}]) => {
    const at = (u: number): Vec3 => [center[0] + ox + Math.cos(rotation) * u, center[1] + oy + height + 0.3 + slope * u, center[2] + oz - Math.sin(rotation) * u]
    return {
      start: at(-width / 2),
      end: at(width / 2),
    }
  })
  return {
    runs: [...(Object.keys(hallwayFloors) as Array<keyof typeof hallwayFloors>).map(level), ...Object.values(upperFlights).map(rake)],
    walls: edges,
  }
}
function level(id: keyof typeof hallwayFloors): Run {
  const {center: [cx, cz], size: [w, d], floorY} = hallwayFloors[id]
  const y = floorY + headroom
  const x = cx - w / 2
  const z = cz - d / 2
  const panel = new Panel(w, d, (u, v, drop) => [x + u, y - drop, z + v])
  const light = Object.values(hallwayLights).find(([lx, , lz]) => Math.abs(lx + ox - cx) < w / 2 && Math.abs(lz + oz - cz) < d / 2)
  return {
    panel,
    lamp: light && [light[0] + ox, y, light[2] + oz],
    id,
  }
}
