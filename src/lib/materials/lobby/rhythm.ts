import {wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import lobbyVault from '#src/lib/gallery/lobbyVault.ts'
import {forgeWindow} from '#src/lib/gallery/lobbyWindows.ts'

/**
 * Where the patterns of the Lobby’s walls stand along them, in meters, so that they keep to the balcony’s brackets, the doorways and the pictures.
 *
 * Along the long walls these are world z, the same on both as they mirror each other. Along the end walls they count from the middle and are symmetric about it.
 */
type Places = ReadonlyArray<number>
type Walls<Kind> = {
  long: Kind
  north: Kind
  south: Kind
}

const {bay, halfSpan} = lobbyVault
/** the inner faces of the end walls, where the long walls end */
const [northFace, southFace] = [lobby.northZ + lobby.width / 2 - halfSpan, lobby.southZ - lobby.width / 2 + halfSpan]
/** the axis of the arched doorways in the long walls, a hand’s breadth off the bracket over them */
export const doorAxis = lobby.sideDoorZ
const doorReach = lobby.sideDoorWidth / 2 + wallOpeningTrim
const windowReach = forgeWindow.width / 2 + wallOpeningTrim
/** half the width of a pilaster */
export const pilaster = 0.1875
/** how far the stone surround of the entrance reaches from its middle, and the brass bead along a pilaster from that */
const [surround, bead] = [2.035, 0.022]
const northInner = surround + bead + pilaster
/** both ends of a wall with `places` mirrored to either side of its middle */
const mirrored = (...places: Places): Places => [...places.map(at => -at), ...places].toSorted((a, b) => a - b)

/** The axes of the pilasters. The corners hold half of one on each wall, and the bracket a picture hangs under has none. */
export const pilasters: Walls<Places> = {
  long: [northFace, -4 * bay, -2 * bay, -bay, bay, southFace],
  north: mirrored(northInner, 4.933, halfSpan),
  south: mirrored(2.5, 6.7, halfSpan),
}
/** What the panels of marble end at: pilasters and the casings of the openings. Every picture of the ground floor hangs in the middle of a panel. */
export const panelEdges: Walls<Places> = {
  ...pilasters,
  long: [...pilasters.long, forgeWindow.z - windowReach, forgeWindow.z + windowReach, doorAxis - doorReach, doorAxis + doorReach].toSorted((a, b) => a - b),
}
/** The rondels in the frieze: one under every bracket of the long walls and over every pilaster of the end walls. */
export const rondels: Walls<Places> = {
  long: Array.from({length: 9}, (_, index) => (index - 7) * bay || doorAxis),
  north: mirrored(northInner, 4.933),
  south: mirrored(2.5, 6.7),
}
/** how far the rays of a sun reach */
export const sunRadius = 1.74
/** The suns that rise from the dado, one under every other bracket and half of one on either side of each corner. The doorways and windows take the turns between them, and the pictures hang where no sun rises. */
export const suns: Walls<Places> = {
  long: [northFace, -4 * bay, -2 * bay, southFace],
  north: [-halfSpan, halfSpan],
  south: [-halfSpan, halfSpan],
}
export const midpoints = (places: Places): Places => places.slice(1).map((at, index) => (at + places[index]) / 2)
