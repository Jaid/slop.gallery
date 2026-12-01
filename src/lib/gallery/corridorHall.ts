import type {PendantMount} from './pendants/CeilingProbe.ts'
import type {Vec3} from './types.ts'

import {wallFace} from './architectureDimensions.ts'
import corridor, {corridorHallSpan, corridorPassage} from './corridor.ts'
import {lodgeWindow} from './lodge.ts'
import {passageLightDrop} from './pendants/mounts.ts'

const {start: [x, z], from, to} = corridorHallSpan
const north = z + from
const south = z + to
const meridian = corridor.center[1]
const windowHalfBay = 2.55
const meridianHalfBay = 3.25

/** The straight hall’s section and datums in meters. The vault’s spring lies below its intersection with the wall, safely above the Lodge window. */
export const corridorHall = {
  x,
  north,
  south,
  meridian,
  floorY: corridor.floorY,
  clearHalfWidth: corridor.size[0] / 2 - wallFace,
  dado: lodgeWindow.bottom - corridor.floorY,
  crown: corridor.height - 0.02,
  spring: 2.76,
  window: lodgeWindow.z,
} as const

const section = (start: number, end: number, count: number) => Array.from({length: count + 1}, (_, i) => start + (end - start) * i / count)
// Set out the joints from the actual window and the hall’s midpoint, distributing the remaining bays on either side.
const joints = [
  north,
  lodgeWindow.z - windowHalfBay,
  ...section(lodgeWindow.z + windowHalfBay, meridian - meridianHalfBay, 3),
  ...section(meridian + meridianHalfBay, south, 5),
]

export const corridorBays = joints.slice(0, -1).map((start, index) => {
  const end = joints[index + 1]
  const center = (start + end) / 2
  const kind = start < lodgeWindow.z && lodgeWindow.z < end ? 'window' : (start < meridian && meridian < end ? 'meridian' : 'regular')
  const width = kind === 'meridian' ? 2.35 : 1.24
  const height = kind === 'meridian' ? 3.145 : 3.221
  const length = end - start - (kind === 'meridian' ? 1.65 : 1.44)
  const lamp: Vec3 = [x, corridor.floorY + height - 0.39, center]
  const id = kind === 'regular' ? `coffer_${String(index + 1).padStart(2, '0')}` : `coffer_${kind}`
  return {
    id,
    kind,
    start,
    end,
    center,
    width,
    height,
    length,
    lamp,
  } as const
})

/** Piers at the joint of every bay; paired deeper ribs announce the central crossing. The first and last stay inside the hall, clear of the elbows. */
export const corridorPortals = joints.map((joint, i) => {
  const major = Math.abs(joint - meridian) <= meridianHalfBay + 1e-8 || i === 0 || i === joints.length - 1
  const depth = major ? 0.34 : 0.23
  const inset = major ? 0.205 : 0.157
  // Expose a narrow strip of vault at each threshold. The portal caps must not share the vault’s end planes.
  const setback = depth / 2 + 0.024
  const center = i === 0 ? joint + setback : (i === joints.length - 1 ? joint - setback : joint)
  return {
    center,
    depth,
    inset,
    major,
  } as const
})

/** Warm pendants over the timber elbows announce both exits from the new hall. */
export const corridorTurnLanterns: ReadonlyArray<PendantMount> = [corridorHallSpan.start, corridorHallSpan.end].map(([turnX, turnZ]) => {
  const crown = corridorPassage.floorY + corridorPassage.height
  return {
    anchor: [turnX, crown, turnZ],
    normal: [0, -1, 0],
    drop: passageLightDrop,
    light: [turnX, crown - passageLightDrop, turnZ],
  }
})

/** The two wall-mounted displays at the crossing are inside the existing walls, not extensions of the room’s footprint. */
export const corridorSurveyPanel = {
  width: 3.74,
  bottom: 0.24,
  top: 2.628,
  centerY: 1.53,
  plateWidth: 2.85,
  plateHeight: 1.47,
  bodyDepth: 0.094,
} as const
