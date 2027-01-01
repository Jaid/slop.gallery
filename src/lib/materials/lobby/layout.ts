import {float, normalWorldGeometry, positionWorld, select, vec2} from 'three/tsl'

import {corniceBands, defaultBaseboardHeight, wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import entrance from '#src/lib/gallery/entrance.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import lobbyVault from '#src/lib/gallery/lobbyVault.ts'
import {salonWindow} from '#src/lib/gallery/lobbyWindows.ts'
import {openingArc} from '#src/lib/placement/wallGeometry.ts'
import walls from '#src/rooms/lobby/walls.ts'

import {wallPlane} from '../walls/wallPlane.ts'

const arch = openingArc(walls.west.holes!.vesper)
const architrave = entrance.width / 2 + 0.32
export const cornice = walls.west.height - corniceBands[0].drop - corniceBands[0].height / 2
const rose = lobbyVault.rose
export const roseFrame = rose.radius + 0.54

/** Distances from the actual casings, in meters. The side walls continue across two meshes each, and the north wall across the lunette. Neither UVs nor mesh-local positions continue with them. */
export default function layout() {
  const plane = wallPlane()
  const {p} = plane
  const {x, y, z} = positionWorld
  const long = normalWorldGeometry.x.abs().greaterThan(0.5)
  const archway = vec2(z.sub(lobby.sideDoorZ), y.sub(arch.center).max(0)).length().sub(arch.radius + wallOpeningTrim)
  const window = z.sub(salonWindow.z).abs().sub(salonWindow.width / 2).max(y.sub(salonWindow.top)).max(float(salonWindow.bottom).sub(y)).sub(wallOpeningTrim)
  const south = x.abs().sub(lobby.antechamberDoorWidth / 2).max(y.sub(walls.south.holes!.antechamber.height)).sub(wallOpeningTrim)
  const door = vec2(x, y.sub(entrance.spring).max(0)).length().sub(architrave)
  const wheel = vec2(x, y.sub(lobbyVault.springY + rose.rise))
  const north = door.min(wheel.length().sub(roseFrame))
  const casing = select(long, archway.min(window), select(normalWorldGeometry.z.greaterThan(0), north, south)).toVar()
  const corner = select(long, z.sub(lobby.northZ).min(float(lobby.southZ).sub(z)).sub(wallFace), float(lobbyVault.halfSpan).sub(x.abs()))
  // The cornice projects from the wall; the cladding begins again on the far side.
  const edge = casing.min(corner).min(y.sub(defaultBaseboardHeight)).min(y.sub(cornice).abs())
  return {
    ...plane,
    casing,
    corner,
    edge,
    wheel,
    // Above the cornice the three short faces are only narrow strips behind the balcony brackets.
    lunette: normalWorldGeometry.z.greaterThan(0.5).and(y.greaterThan(5.25)),
    width: p.fwidth().max(0.00001),
  }
}

/** A whole number of motifs between casings, stopping short of the corners. The upper course clears the side arches and south door but not the taller main entrance. The broad glass openings get plain heads and sills. */
export function course(pitch: number, inset: number, end: number) {
  const {x, y, z} = positionWorld
  const side = normalWorldGeometry.x.abs().greaterThan(0.5)
  const north = normalWorldGeometry.z.greaterThan(0)
  const over = y.greaterThan(2.65)
  const jamb = arch.radius + wallOpeningTrim + inset
  const pane = salonWindow.width / 2 + wallOpeningTrim + inset
  const limit = lobbyVault.halfSpan - end
  const start = lobby.northZ + wallFace + end
  const stop = lobby.southZ - wallFace - end
  const before = vec2(salonWindow.z + pane, lobby.sideDoorZ - jamb)
  const after = vec2(lobby.sideDoorZ + jamb, stop)
  const lintel = vec2(salonWindow.z + pane, stop)
  const along = select(z.lessThan(salonWindow.z), vec2(start, salonWindow.z - pane), select(over, lintel, select(z.lessThan(lobby.sideDoorZ), before, after)))
  const across = select(north, vec2(architrave + inset, limit), select(over, vec2(-limit, limit), vec2(lobby.antechamberDoorWidth / 2 + wallOpeningTrim + inset, limit)))
  const ends = select(side, along, across)
  const s = select(side, z, select(over.and(north.not()), x, x.abs()))
  const span = ends.y.sub(ends.x)
  const left = s.sub(ends.x)
  return {
    distance: left.min(ends.y.sub(s)),
    phase: left.div(span).mul(span.div(pitch).round()).sub(0.5),
  }
}
