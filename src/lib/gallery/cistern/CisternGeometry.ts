import type {Vec3} from '../types.ts'

import {lerp} from 'math'
import {BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3} from 'three/webgpu'

import {mergeParts} from '../../geometry.ts'
import {openingReveal} from '../BarredOpeningGeometry.ts'
import {climbCulvert} from '../climb.ts'
import {cistern, cisternChannel, cisternFloorHeight, cisternWalls} from './cistern.ts'
import {cisternWindow} from './window.ts'

type Section = ReadonlyArray<readonly [lateral: number, y: number]>

/** how many stations the channel’s collider is cut into along it: coarsely, as a welded collider cut into triangles a few centimeters long holds an orb at rest in it until it falls asleep */
const collisionStations = 190
/** how many pieces the channel’s round bottom is cut into, for the eye and for its collider, which an odd count leaves a level facet along its bottom, for an orb to roll along */
const bottomSegments = [12, 15] as const
/** how many pieces the cistern’s floor is cut into along each of the channel’s legs and round its turn, and how many rings it is cut into inside and outside the channel: it falls evenly out from the channel along every spoke, so a few rings follow it */
const [legSegments, turnSegments, innerRings, outerRings] = [8, 48, 3, 2] as const
const {bore, head, leg, length, loop, turn} = cisternChannel
const turnLength = turn.to - turn.from
const lipAlong = length
/** How far along the channel, from `from` to its lip: evenly over its stretch in the cistern, out of `count` stations along all of it, and five through the culvert. */
const alongs = (count: number, from = 0) => {
  const inside = Math.round(count * (loop - from) / length)
  return [
    ...Array.from({length: inside}, (_, index) => lerp(from, loop, index / inside)),
    ...Array.from({length: 5}, (_, index) => lerp(loop, length, index / 4)),
  ]
}
/**
 * The stations the channel’s stone is drawn at: where the floor’s spokes meet it, so its sides meet the floor’s edge at the same points, where its head starts and ends rising and five through the culvert. Between them its bottom and its sides run straight, but round the turn.
 */
const visibleAlongs = [
  ...Array.from({length: legSegments}, (_, index) => leg * index / legSegments),
  ...Array.from({length: turnSegments}, (_, index) => turn.from + turnLength * index / turnSegments),
  ...Array.from({length: legSegments}, (_, index) => turn.to + leg * index / legSegments),
  ...Array.from({length: 5}, (_, index) => lerp(loop, length, index / 4)),
  ...head,
].filter((along, index, all) => all.findIndex(other => Math.abs(other - along) < 1e-9) === index).toSorted((a, b) => a - b)
/** Where a point of the channel’s section lies `along` meters down it, `lateral` meters to the right of its middle, at the height `y`. */
function place(along: number, lateral: number, y: number): Vec3 {
  const {point: [x, , z], direction: [dx, , dz]} = cisternChannel.at(along)
  const norm = Math.hypot(dx, dz)
  return [x - dz / norm * lateral, y, z + dx / norm * lateral]
}
/** The channel’s round bottom from its left side to its right, with its upright sides up to `top`; up its head, only what of it lies under `top`. */
function groove(along: number, top: number, segments: number): Section {
  const middle = cisternChannel.bed(along) + bore
  return [
    [-bore, top],
    ...Array.from({length: segments + 1}, (_, index): readonly [number, number] => {
      const angle = Math.PI * index / segments
      return [-bore * Math.cos(angle), Math.min(middle - bore * Math.sin(angle), top)]
    }),
    [bore, top],
  ]
}
/** how high the channel’s sides stand `along` meters down it: up to the floor beside it, through the walls up to its rim */
const sideTop = (along: number) => (along <= loop ? cistern.apronEdge(along) : cisternChannel.rim(along))
/** Which way is right of the channel `along` meters down it, scaled by `side`. */
const rightOf = (along: number, side = 1) => {
  const [x, , z] = place(along, side, 0)
  const [mx, , mz] = place(along, 0, 0)
  return [x - mx, 0, z - mz] as Vec3
}
/** The stone that lines the window through the cistern’s flat wall and the vestibule’s round wall back to back with it, out to where the round wall’s center line curves furthest away from the flat wall’s, at its jambs. */
export function cisternWindowGeometry() {
  const wall = cisternWalls.find(value => value.id === 'bastion-cistern_flat')!
  return openingReveal(wall, wall.holes!.find(value => value.name === 'vestibule')!, cisternWindow.gap)
}
/**
 * A strip swept through the sections at the stations along the channel, facing the side `toward` points to from the section’s first point, at the first station where it lies apart from the next point.
 * Smooth along the channel and across the section.
 */
function strip(along: ReadonlyArray<number>, section: (along: number) => Section, toward: Vec3) {
  const rows = along.map(value => section(value).map(([lateral, y]) => place(value, lateral, y)))
  const columns = rows[0].length
  const positions = rows.flat(2)
  // at the first station where the section’s first two points lie apart, as up the channel’s head they meet
  const normal = new Vector3
  for (const [index, row] of rows.slice(0, -1).entries()) {
    const [a, b, c] = [row[0], row[1], rows[index + 1][0]].map(point => new Vector3(...point))
    normal.copy(b.sub(a).cross(c.sub(a)))
    if (normal.lengthSq() > 1e-12) {
      break
    }
  }
  const flip = normal.dot(new Vector3(...toward)) > 0
  const indices: Array<number> = []
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const first = row * columns + column
      const [right, below, diagonal] = [first + 1, first + columns, first + columns + 1]
      indices.push(...flip ? [first, right, below, right, diagonal, below] : [first, below, right, right, below, diagonal])
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
/** A flat cap across the channel `along` meters down it, filling the outline, facing along the channel or back up it. */
function cap(along: number, outline: Section, forward: boolean) {
  const corners = outline.map(([lateral, y]) => place(along, lateral, y))
  const triangles = ShapeUtils.triangulateShape(outline.map(([lateral, y]) => new Vector2(lateral, y)), [])
  const {direction} = cisternChannel.at(along)
  const facing = new Vector3(...direction)
  facing.multiplyScalar(forward ? 1 : -1)
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flat(), 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(corners.flatMap(() => facing.toArray()), 3))
  const [first, u, v] = [new Vector3, new Vector3, new Vector3]
  geometry.setIndex(triangles.flatMap(([a, b, c]) => {
    first.fromArray(corners[a])
    u.fromArray(corners[b]).sub(first)
    v.fromArray(corners[c]).sub(first)
    return u.cross(v).dot(facing) > 0 ? [a, b, c] : [a, c, b]
  }))
  return geometry
}
/**
 * Where the floor’s pieces lie round the channel, each on a line square to the line between the ends of its legs, from the start of the channel to its end: the point on that line, and which way the line runs from it, out of the cistern.
 * Beside the legs, the points lie along that line and the lines run east and west; round the turn, the points all lie at the turn’s center and the lines fan out from it.
 */
const floorSpokes = (() => {
  const [x, z] = turn.center
  const face = z + leg
  return [
    ...Array.from({length: legSegments}, (_, index) => ({
      base: [x, face - leg * index / legSegments] as const,
      out: [1, 0] as const,
    })),
    ...Array.from({length: turnSegments}, (_, index) => {
      const angle = Math.PI * index / turnSegments
      return {
        base: [x, z] as const,
        out: [Math.cos(angle), -Math.sin(angle)] as const,
      }
    }),
    ...Array.from({length: legSegments + 1}, (_, index) => ({
      base: [x, z + leg * index / legSegments] as const,
      out: [-1, 0] as const,
    })),
  ]
})()
/** How far out along each of the floor’s spokes the round wall’s center line lies. */
const wallReach = floorSpokes.map(({base: [x, z], out: [dx, dz]}) => {
  const [cx, cz] = cistern.center
  const [ox, oz] = [x - cx, z - cz]
  const along = ox * dx + oz * dz
  return -along + Math.sqrt(along ** 2 - (ox ** 2 + oz ** 2 - cistern.radius ** 2))
})
/** The floor between the rings, each `reach(spoke)` meters out along every spoke, facing up. */
function floorBand(rings: ReadonlyArray<(spoke: number) => number>) {
  const positions = rings.flatMap(reach => floorSpokes.flatMap(({base: [x, z], out: [dx, dz]}, spoke) => {
    const [px, pz] = [x + dx * reach(spoke), z + dz * reach(spoke)]
    return [px, cisternFloorHeight(px, pz), pz]
  }))
  const indices: Array<number> = []
  const columns = floorSpokes.length
  for (let row = 0; row < rings.length - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const first = row * columns + column
      const [next, outer, diagonal] = [first + 1, first + columns, first + columns + 1]
      // Rings grow outward, counter-clockwise seen from above; where they start at a single point round the turn, the triangles there fold away to nothing.
      indices.push(first, outer, next, next, outer, diagonal)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
/** The floor’s edge along the face of the flat wall from `from` to `to` along x, down to the wall’s foot, facing out of the cistern, where the window and the culvert open over and under the floor. */
function floorSkirt(from: number, to: number) {
  const z = turn.center[1] + leg
  const steps = Math.ceil((to - from) / 0.1)
  const positions = Array.from({length: steps + 1}, (_, step) => {
    const x = lerp(from, to, step / steps)
    return [x, 0, z, x, cisternFloorHeight(x, z), z]
  }).flat()
  const indices = Array.from({length: steps}, (_, step) => {
    const [bottom, top, nextBottom, nextTop] = [step * 2, step * 2 + 1, step * 2 + 2, step * 2 + 3]
    return [bottom, nextBottom, top, top, nextBottom, nextTop]
  }).flat()
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * The cistern’s floor, sunk into which its channel winds, in the world’s frame, see {@link cistern} and {@link cisternChannel}.
 * The floor collides as it shows, the channel’s groove through `channelCollision`, cut more coarsely.
 */
export default class CisternGeometry {
  /** the channel’s groove and, through the walls, the stone it runs out in, and its lip */
  readonly channel: BufferGeometry
  readonly channelCollision: BufferGeometry
  readonly floor: BufferGeometry

  constructor() {
    // Its groove faces in, which its left side does toward its right.
    const channelStrips = (stations: ReadonlyArray<number>, segments: number) => {
      const insideAlongs = stations.filter(along => along <= loop + 1e-9)
      const runAlongs = stations.filter(along => along >= loop - 1e-9)
      return [
        strip(insideAlongs, along => groove(along, sideTop(along), segments), rightOf(0)),
        strip(runAlongs, along => groove(along, sideTop(along), segments), rightOf(loop)),
      ]
    }
    // Through the walls, the stone fills the culvert across, up to the channel’s rim, down to its sill.
    const half = climbCulvert.width / 2 - 0.005
    const runAlongs = visibleAlongs.filter(along => along >= loop - 1e-9)
    const masonry = (side: number) => [
      strip(runAlongs, along => (side > 0 ? [[bore, sideTop(along)], [half, sideTop(along)]] : [[-half, sideTop(along)], [-bore, sideTop(along)]]), [0, 1, 0]),
      strip(runAlongs, along => (side > 0 ? [[half, sideTop(along)], [half, climbCulvert.bottom]] : [[-half, climbCulvert.bottom], [-half, sideTop(along)]]), rightOf(loop, side)),
    ]
    /** The stone across the culvert `along` meters down the channel, round its groove. */
    const culvertOutline = (along: number): Section => [
      [-half, climbCulvert.bottom],
      [half, climbCulvert.bottom],
      [half, sideTop(along)],
      ...groove(along, sideTop(along), bottomSegments[0]).toReversed(),
      [-half, sideTop(along)],
    ]
    this.channel = mergeParts([
      ...channelStrips(visibleAlongs, bottomSegments[0]),
      ...masonry(1),
      ...masonry(-1),
      // where it enters the culvert, under the floor’s edge, and its lip
      cap(loop, culvertOutline(loop), false),
      cap(lipAlong, culvertOutline(lipAlong), true),
    ])
    this.channelCollision = mergeParts(channelStrips(alongs(collisionStations), bottomSegments[1]))
    const [cx] = turn.center
    this.floor = mergeParts([
      floorBand(Array.from({length: innerRings + 1}, (_, ring) => () => cistern.innerEdge * ring / innerRings)),
      floorBand(Array.from({length: outerRings + 1}, (_, ring) => (spoke: number) => lerp(cistern.outerEdge, wallReach[spoke], ring / outerRings))),
      floorSkirt(cx - cistern.radius, cx - cistern.outerEdge),
      floorSkirt(cx - cistern.innerEdge, cx + cistern.innerEdge),
      floorSkirt(cx + cistern.outerEdge, cx + cistern.radius),
    ])
  }

  dispose() {
    for (const geometry of [this.channel, this.channelCollision, this.floor]) {
      geometry.dispose()
    }
  }
}
