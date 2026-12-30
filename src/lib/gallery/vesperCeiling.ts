import {wallTop} from './architectureDimensions.ts'

/** The Vesper’s ceiling, in meters relative to the room’s middle at floor level: a flat soffit runs around the room on top of the walls, from which panels splay up to an elliptical glasshouse on walnut arches, see `winterGarden`. */
const vesperCeiling = {
  /** how far the soffit reaches in from the wall the Vesper shares with the Lobby, whose balcony walk pushes out over it, up to a picture wall on its edge, and from the wall opposite, so the glass stays in the middle of the room */
  setback: 1,
  /** the height of the glasshouse’s ridge, the highest point of the room */
  ridgeY: wallTop + 3.95,
} as const

export default vesperCeiling
