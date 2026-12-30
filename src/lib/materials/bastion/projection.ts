import type {Wall} from '../../placement/wallGeometry.ts'

import {atan, normalGeometry, normalWorldGeometry, positionLocal, positionWorld, select, uniform, vec2} from 'three/tsl'
import {Vector3, Vector4} from 'three/webgpu'

import {wallFace} from '../../gallery/architectureDimensions.ts'
import {wallPosition} from '../../placement/wallGeometry.ts'

/**
 * Unroll each run of walls as one sheet, including the short chords along the apse. Two ends at a sharp corner can start new stones, but not a smooth bend made of a straight, an arc and another straight.
 * The uniform per mesh holds the signed bend radius, station of its middle, whether it’s a wall and whether it takes a separate cut of stone (skirting, reveals and ribs).
 */
export function wallStations(walls: ReadonlyArray<Wall>) {
  const runs = walls.filter(wall => wall.room === 'bastion').map(wall => {
    const end = (distance: number) => {
      const [x, , z] = wallPosition(wall, distance, 0, 0)
      return {
        x,
        z,
        angle: wall.rotation - distance / (wall.curveRadius ?? Infinity),
      }
    }
    return {
      wall,
      left: end(-wall.width / 2),
      right: end(wall.width / 2),
    }
  })
  const stations = new Map<string, Vector4>
  // Endpoints lie on the walls’ center lines. Only accept shallow turns (under 14°), not corners, cross-passages or back-to-back faces.
  const meets = (a: typeof runs[number]['left'], b: typeof a) => Math.hypot(a.x - b.x, a.z - b.z) < 0.001 && Math.cos(a.angle - b.angle) > 0.97
  const lay = (run: typeof runs[number], station: number) => {
    const {wall: {id, width, curveRadius = 0}} = run
    if (stations.has(`wall-${id}`)) {
      return
    }
    stations.set(`wall-${id}`, new Vector4(curveRadius, station, 1, 0))
    const trim = new Vector4(curveRadius, station, 0, 1)
    stations.set(`trim-${id}`, trim)
    stations.set(`cornice-${id}`, trim)
    for (const other of runs) {
      const separation = (width + other.wall.width) / 2
      if (meets(run.right, other.left)) {
        lay(other, station + separation)
      }
      if (meets(other.right, run.left)) {
        lay(other, station - separation)
      }
    }
  }
  for (const run of runs) {
    const [x, , z] = run.wall.center
    // A phase for this run, not the projection itself: even the 45° wall gets the full width of its stones.
    lay(run, x + z * 0.81)
  }
  return stations
}

/** how steeply a vault leans in, as the downward part of its normal, where its own sheet takes over from that of the wall below */
const springing = 0.16
/** The cistern’s dome springs flush with its wall and bends over by itself: how far it leans in where the sheet changes, in radians, about its radius there, in meters, and −1, as there is a bed joint on both sides of that. */
const dome = new Vector3(Math.asin(springing), 1.3, -1)
/** Barrel vaults spring from behind their walls’ faces and lean in already where they come out over them, on a bed of mortar at least this high, in meters. */
const mortarBed = 0.01

/** In meters, before any distortion, folding or per-block offsets. */
export default function projection(walls: ReadonlyArray<Wall>) {
  const stations = wallStations(walls)
  const field = new Vector4(0, 0, 0, 0)
  const trim = new Vector4(0, 0, 0, 1)
  // WallSurface names each mesh after the wall it covers. On the other rooms’ walls this material only lines an opening.
  const wallData = uniform(field).onObjectUpdate(({object}) => {
    const name = object?.name ?? ''
    return stations.get(name) ?? (object?.userData.wall || name.includes('-reveal') || name.endsWith('-ribs') ? trim : field)
  })
  // A barrel vault’s mesh tells its radius.
  const barrels = new Map<number, Vector3>
  const spring = uniform(dome).onObjectUpdate(({object}) => {
    const radius = object?.userData.vaultRadius as number | undefined
    if (!radius) {
      return dome
    }
    return barrels.getOrInsertComputed(radius, () => new Vector3(Math.acos(1 - wallFace / radius) + mortarBed / radius, radius, 0))
  })
  const n = normalWorldGeometry
  const lean = n.y.negate().clamp(-1, 1).asin().sub(spring.x)
  const dressed = wallData.w.greaterThan(0)
  const floor = n.y.greaterThan(0.6).and(dressed.not()).toVar()
  const radius = wallData.x
  // Along local x, or around the arc as in wallCoordinates. The jambs run radially, so turn into their depth instead.
  const radial = vec2(positionLocal.x, radius.sub(positionLocal.z)).mul(radius.sign())
  const round = radius.notEqual(0).and(normalGeometry.xz.dot(vec2(radial.x.negate(), radial.y)).abs().greaterThan(radius.abs().mul(0.5)).or(n.y.abs().greaterThan(0.6)))
  const straight = select(normalGeometry.x.abs().greaterThan(0.78), positionLocal.z, positionLocal.x)
  const along = select(round, atan(radial.x, radial.y).mul(radius), straight)
  const length = along.add(wallData.y).toVar()
  const wall = vec2(length, positionWorld.y)
  // Fan out the soffit toward the springs. The paving stays in world x/z across slabs, ramps and pools.
  const vault = n.y.lessThan(-springing)
  const soffit = positionWorld.xz.sub(n.xz.mul(n.y.add(1)).mul(0.86))
  const p = select(vault, soffit, select(n.y.greaterThan(0.6), positionWorld.xz, wall)).toVar()
  return {
    /** distance along the vault to where the sheet changes, for a bed joint to hide the change in; a barrel vault is all mortar below that, as its facets lean in a little more or less than its arch does */
    seat: lean.max(lean.mul(spring.z)).mul(spring.y),
    p,
    length,
    dressed,
    wallFace: wallData.z,
    vault,
    floor,
  }
}
