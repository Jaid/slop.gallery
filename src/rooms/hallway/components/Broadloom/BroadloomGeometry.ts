import type {FloorRectangle} from '#src/lib/gallery/floors.ts'
import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {baseboardBandFront} from '#src/lib/gallery/architectureDimensions.ts'
import {hallwayFlights, hallwayFloors, hallwayOrigin} from '#src/lib/gallery/hallway.ts'
import walls from '#src/rooms/hallway/walls.ts'
import {placeWalls} from '#src/rooms/lib/walls.ts'

/** a straight baseboard: whether it runs along x instead of z, where it stands on the other axis, on which floor and from where to where, in museum meters */
type Board = {
  across: boolean
  at: number
  max: number
  min: number
  y: number
}
/** a line across a flight: how far down the flight and how high it lies, how far down the carpet, which way it faces, from up at 0 to down the flight at π/2, and how much light the edge between a tread and a riser leaves it */
type Row = {
  along: number
  cloth: number
  facing: number
  light: number
  y: number
}

/** how far from a baseboard the shade changes too fast for the vertices of a plain field */
const falloffs = [0, baseboardBandFront, 0.29, 0.44, 0.75]
/** the radius the carpet bends round the edge of a tread with, which is also how far it hangs in front of the risers */
export const nosing = 0.012
const [noseSteps, creaseLight] = [3, 0.5]
/** The straight baseboards, cut at the arches, which cast no shade. */
function skirting(): Array<Board> {
  return placeWalls('hallway', hallwayOrigin, Object.entries(walls)).filter(wall => !wall.slope).flatMap(({center: [cx, y, cz], width, holes = [], rotation}) => {
    const across = Math.abs(Math.cos(rotation)) > 0.5
    const along = across ? cx : cz
    const at = across ? cz : cx
    // The three arches all face south.
    const ends = [...holes.map(({u}) => u), width / 2]
    return ends.map((end, i) => ({
      across,
      at,
      y,
      min: along + (i ? holes[i - 1].u + holes[i - 1].width / 2 : -width / 2),
      max: along + end - (holes[i]?.width ?? 0) / 2,
    }))
  })
}
/** Where to cut the floors along one axis: seldom in the field, often where the light falls off. Both sides of every join take the same cuts, a flight’s too, even where three floors meet. */
function cuts(boards: ReadonlyArray<Board>, across: boolean) {
  const lines = new Set<number>
  for (const board of boards) {
    for (const edge of board.across === across ? [board.min, board.max] : [board.at]) {
      for (const distance of falloffs) {
        lines.add(Math.round((edge - distance) * 10_000) / 10_000)
        lines.add(Math.round((edge + distance) * 10_000) / 10_000)
      }
    }
  }
  return [...lines].toSorted((a, b) => a - b)
}
const falloff = (distance: number) => 1 - 0.66 * Math.exp(-6.8 * Math.max(0, distance - baseboardBandFront))
function shade(boards: ReadonlyArray<Board>, x: number, z: number) {
  let eastWest = 1
  let northSouth = 1
  for (const {across, at, min, max} of boards) {
    const along = across ? x : z
    const end = Math.max(0, min - along, along - max)
    const distance = Math.hypot(end, (across ? z : x) - at)
    if (across) {
      northSouth = Math.min(northSouth, distance)
    } else {
      eastWest = Math.min(eastWest, distance)
    }
  }
  return falloff(eastWest) * falloff(northSouth)
}
const span = (lines: ReadonlyArray<number>, center: number, length: number) => [center - length / 2, ...lines.filter(value => Math.abs(center - value) < length / 2 - 1e-5), center + length / 2]
/** The rows of a flight from its head to its foot: over the landing at its head, if it has one, then round the nosing of every step, straight down its riser and on over the tread below. */
function rows({count, entryLanding, length, rise, run, start}: StairFlight) {
  const list: Array<Row> = []
  let cloth = 0
  const add = (along: number, y: number, facing: number, light: number) => {
    const last = list.at(-1)
    cloth += last ? Math.hypot(along - last.along, y - last.y) : 0
    list.push({
      along,
      y,
      facing,
      light,
      cloth,
    })
  }
  if (entryLanding) {
    add(0, start[1], 0, 1)
  }
  for (let step = 0; step < count; step++) {
    const edge = entryLanding + step * run
    const top = start[1] - step * rise
    const foot = top - rise
    const face = edge + nosing
    for (let i = 0; i <= noseSteps; i++) {
      const angle = i / noseSteps * Math.PI / 2
      add(edge + Math.sin(angle) * nosing, top - nosing + Math.cos(angle) * nosing, angle, 1)
    }
    add(face, foot + 0.05, Math.PI / 2, 0.88)
    add(face, foot, Math.PI / 2, creaseLight)
    add(face, foot, 0, creaseLight)
    add(face + 0.05, foot, 0, 0.88)
    add(face + 0.13, foot, 0, 1)
  }
  add(length, start[1] - count * rise, 0, 1)
  return list
}

/** One carpet over all the level `floors` and down every one of the `flights`, or only those given, wall to wall, right on their colliders. Dye, pile and shade carry on across every join. */
export default class BroadloomGeometry extends BufferGeometry {
  constructor({flights = hallwayFlights, floors = Object.values(hallwayFloors)}: {
    flights?: ReadonlyArray<StairFlight>
    floors?: ReadonlyArray<FloorRectangle & {floorY: number}>
  } = {}) {
    super()
    const positions: Array<number> = []
    const normals: Array<number> = []
    const cloth: Array<number> = []
    const shades: Array<number> = []
    const indices: Array<number> = []
    const boards = skirting()
    const onFloor = (floorY: number) => boards.filter(({y}) => Math.abs(y - floorY) < 1e-5)
    /** Joins the last vertex of a grid to the row before it, `columns` wide. */
    const join = (columns: number, flipped: boolean) => {
      const d = positions.length / 3 - 1
      const [a, b, c] = [d - columns - 1, d - columns, d - 1]
      indices.push(...flipped ? [a, d, c, a, b, d] : [a, c, d, a, d, b])
    }
    for (const {floorY, size: [width, depth], center: [cx, cz]} of floors) {
      const near = onFloor(floorY)
      const xs = span(cuts(near, true), cx, width)
      const zs = span(cuts(near, false), cz, depth)
      for (const [row, z] of zs.entries()) {
        for (const [column, x] of xs.entries()) {
          positions.push(x, floorY, z)
          normals.push(0, 1, 0)
          cloth.push(x, z)
          shades.push(shade(near, x, z))
          if (row && column) {
            join(xs.length, false)
          }
        }
      }
    }
    for (const flight of flights) {
      const {start, end, heading: [hx, hz], length, width} = flight
      const [above, below] = [onFloor(start[1]), onFloor(end[1])]
      const half = width / 2
      const own = falloffs.flatMap(distance => [distance - half, half - distance])
      const joined = cuts([...above, ...below], !hx).map(line => (hx ? (line - start[2]) * hx : (start[0] - line) * hz))
      const sides = span([...own, ...joined].toSorted((a, b) => a - b), 0, width).filter((side, i, all) => !i || side > all[i - 1] + 1e-5)
      const list = rows(flight)
      // The last tread lies level with the floor it leads to. Where the carpet covers that floor too, the tread’s belongs to it, and the cut in the cloth hides in the edge under the last riser. Otherwise, the carpet ends there on stone.
      const runsOn = below.length > 0
      const lastRiser = list.length - 4
      for (const [row, {along, cloth: down, facing, light, y}] of list.entries()) {
        const [cos, sin] = [Math.cos(facing), Math.sin(facing)]
        for (const [column, side] of sides.entries()) {
          const at = (distance: number) => [start[0] + hx * distance - hz * side, start[2] + hz * distance + hx * side] as const
          const [x, z] = at(along)
          positions.push(x, y, z)
          normals.push(hx * sin, cos, hz * sin)
          cloth.push(...at(runsOn && row >= lastRiser ? along : down))
          // The shade of the carpet’s floors at either end passes into that of the walls along the flight.
          const beside = falloff(half - Math.abs(side))
          const [atHead, atFoot] = [Math.max(0, 1 - along / 0.5), runsOn ? Math.max(0, 1 - (length - along) / 0.5) : 0]
          shades.push(light * (beside + (shade(above, ...at(0)) - beside) * atHead + (shade(below, ...at(length)) - beside) * atFoot))
          // A riser and the tread it stands on meet in two rows, one facing each way, with nothing between them.
          if (row && column && down > list[row - 1].cloth) {
            join(sides.length, true)
          }
        }
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.setAttribute('normal', new Float32BufferAttribute(normals, 3))
    this.setAttribute('cloth', new Float32BufferAttribute(cloth, 2))
    this.setAttribute('shade', new Float32BufferAttribute(shades, 1))
    this.setIndex(indices)
  }
}
