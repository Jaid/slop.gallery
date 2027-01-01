import type {OpeningLining} from '#src/lib/gallery/openingReveals.ts'

import {pairedLinings} from '#src/lib/gallery/openingReveals.ts'

/** A material of ArchitectureMaterials, or the casing on this side of the opening. Naming them keeps materials outside the world’s reach lazy. */
export type LiningFinish = 'calacatta' | 'castleStone' | 'lobbyTrim' | 'trim' | 'walnutLining' | 'windowReveal'
type Lining = OpeningLining<LiningFinish>
type Opening = readonly [wall: string, hole: string]
const walls = new Map<string, Map<string, Lining>>
function line([wall, hole]: Opening, lining: Lining) {
  walls.getOrInsertComputed(wall, () => new Map).set(hole, lining)
}
/** Specify both sides together. The second material takes its share at the second end, measured through both walls. */
function through(first: Opening, second: Opening, from: LiningFinish, to: LiningFinish = from, share = 0) {
  const [a, b] = pairedLinings(from, to, share)
  line(first, a)
  line(second, b)
}
const stone = {material: 'lobbyTrim'} as const
const casing = {material: 'trim'} as const
const ashlar = {material: 'castleStone'} as const
// From the Lobby, its marble runs on until the last tenth, even over the wider feet of the arches.
through(['lobby-west', 'vesper'], ['vesper-east', 'lobby'], 'lobbyTrim', 'trim', 0.1)
through(['lobby-east', 'banquet'], ['banquet-west', 'lobby'], 'lobbyTrim', 'calacatta', 0.1)
through(['lobby-south', 'antechamber'], ['antechamber-north', 'lobby'], 'lobbyTrim', 'trim', 0.1)
for (const side of ['east', 'west']) {
  through(['lobby-upper_south', `hallway_${side}`], [`hallway-north_${side}`, 'lobby'], 'lobbyTrim', 'trim', 0.1)
}
through(['lobby-upper_east', 'salon'], ['salon-upper_west', 'lobby'], 'lobbyTrim', 'trim', 0.1)
// All stone at the Salon window. At the Forge glass it meets the enameled iron on the center line.
through(['lobby-extension_east', 'salon_window'], ['salon-west', 'lobby_window'], 'lobbyTrim')
through(['lobby-extension_west', 'forge_window'], ['forge-east', 'lobby_window'], 'lobbyTrim', 'trim', 0.5)
through(['banquet-north', 'salon'], ['salon-south', 'banquet'], 'calacatta', 'trim', 0.1)
// A cream return under the dome, stone into both lantern halls and on to the stairways.
through(['antechamber-west', 'arch'], ['antechamber-west_east', 'arch'], 'trim', 'lobbyTrim', 0.9)
through(['antechamber-east', 'arch'], ['antechamber-east_west', 'arch'], 'trim', 'lobbyTrim', 0.9)
line(['antechamber-west_south', 'stairs'], stone)
line(['antechamber-east_east', 'stairway'], stone)
line(['hallway-landing_north', 'stairs'], casing)
// One run of walnut through each double wall; the last, single wall carries its own joinery into the Corridor.
through(['vesper-south', 'sienna'], ['sienna-north', 'vesper'], 'trim', 'walnutLining', 0.9)
through(['sienna-south', 'vestibule'], ['sienna-vestibule_north', 'sienna'], 'walnutLining')
line(['sienna-vestibule_west', 'corridor'], casing)
// The Lodge’s cedar window tunnels meet the timber halfway through the Lodge wall itself, not halfway through the tunnel.
const windowLining: Lining = {
  material: 'windowReveal',
  edge: {
    material: 'trim',
    share: 0.5,
  },
}
line(['lodge-west', 'window'], windowLining)
line(['lodge-east', 'east_window'], windowLining)
line(['lodge-north', 'corridor'], casing)
line(['lodge-east', 'bastion'], casing)
line(['moonfall-east', 'stairway'], casing)
line(['moonfall-north', 'exhibition'], casing)
// Carry the Bastion’s masonry through the adjoining wall too. The other passages already have their walls’ finish throughout.
line(['forge-vestibule', 'bastion'], ashlar)
for (const name of ['gate', 'west_window', 'east_window']) {
  line(['oculus-north', name], ashlar)
}

export default function liningOf(wall: string, hole: string) {
  return walls.get(wall)?.get(hole)
}
