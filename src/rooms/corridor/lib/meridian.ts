import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import corridor, {corridorHallSpan, corridorPassage} from '#src/lib/gallery/corridor.ts'
import {lodgeWindow} from '#src/lib/gallery/lodge.ts'

const run = corridorPassage.spans[corridorHallSpan]
const north = run.start[1] + run.from
const south = run.start[1] + run.to
const crown = corridor.height

/** Dimensions of the Meridian’s depressed vault, in meters relative to the passage floor. */
export const meridian = {
  x: corridor.center[0],
  floorY: corridor.floorY,
  north,
  south,
  crown,
  spring: 2.76,
  // The roof springs just inside the structural walls’ solids so there is no seam through to the void.
  radius: corridor.size[0] / 2 - wallFace + 0.003,
  opalY: crown - 0.19,
  lampY: crown - 0.38,
} as const

// Two slightly wider bays at the Lodge end put the window on the exact axis of its own bay.
const entryPitch = (lodgeWindow.z - north) / 1.5
const entryBays = 2
const regularBays = 10
const entryEnd = north + entryPitch * entryBays
const regularPitch = (south - entryEnd) / regularBays
export const meridianGrid = {
  entryEnd,
  entryPitch,
  entryBays,
  regularPitch,
} as const

/** Bay boundaries are shared by the ribs, pilasters, pavement joints and ceiling panels. */
export const meridianRibs = Array.from({length: entryBays + regularBays + 1}, (_, index) => (
  index <= entryBays ? north + index * entryPitch : entryEnd + (index - entryBays) * regularPitch
))

const specialLamps: Partial<Record<number, string>> = {
  0: 'hall_north',
  1: 'hall_window',
  [meridianRibs.length - 2]: 'hall_south',
}
export const meridianBays = meridianRibs.slice(1).map((end, index) => ({
  number: index + 1,
  z: (meridianRibs[index] + end) / 2,
  lamp: specialLamps[index] ?? `hall_${index + 1}`,
}))

/** The survey dial marks the midpoint of the walk. Its back sits on the east wall’s face. */
export const meridianDial = {
  bay: meridianBays[6],
  x: meridian.x + corridor.size[0] / 2 - wallFace,
  y: meridian.floorY + 1.59,
  radius: 1.08,
} as const

/** The wayfinding stations have matching compass inlays in the floor. */
export const meridianStations = [
  {
    bay: meridianBays[0],
    title: 'The Meridian',
    legend: '←  Sienna',
    note: 'North entrance',
  },
  {
    bay: meridianBays[1],
    title: 'The Lodge',
    legend: 'Viewing window',
    note: 'Across the hall',
  },
  {
    bay: meridianDial.bay,
    title: 'The Meridian',
    legend: 'Survey datum',
    note: 'Across the hall',
  },
  {
    bay: meridianBays.at(-1)!,
    title: 'The Meridian',
    legend: 'Lodge  →',
    note: 'South entrance',
  },
] as const
