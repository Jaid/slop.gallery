import type {StonePart} from './ashlar.ts'
import type {LobbyWallId} from './lobbyWallIds.ts'
import type {MeshStandardNodeMaterial} from 'three/webgpu'

import CipollinoMaterial from './CipollinoMaterial.ts'
import FanlightStuccoMaterial from './FanlightStuccoMaterial.ts'
import {lobbyWall} from './lobbyWallParameter.ts'
import OnionskinCipollinoMaterial from './OnionskinCipollinoMaterial.ts'
import PrecutCipollinoMaterial from './PrecutCipollinoMaterial.ts'
import ReededMarbleMaterial from './ReededMarbleMaterial.ts'
import TampedEarthMaterial from './TampedEarthMaterial.ts'

/** The material of every finish of the Lobby’s walls by its id, unbuilt, in the order of `lobbyWallIds`. */
export const lobbyWalls = {
  cipollino: CipollinoMaterial,
  precut: PrecutCipollinoMaterial,
  onionskin: OnionskinCipollinoMaterial,
  reeded: ReededMarbleMaterial,
  fanlight: FanlightStuccoMaterial,
  tamped: TampedEarthMaterial,
} as const satisfies Record<LobbyWallId, new (part: StonePart) => MeshStandardNodeMaterial>

/** Builds the slabs of the Lobby’s walls or the trim that frames them, a new one for every call, in the finish `?lobby_wall` picks unless told otherwise. */
export function createLobbyWall(part: StonePart, id: LobbyWallId = lobbyWall): MeshStandardNodeMaterial {
  const Finish = lobbyWalls[id]
  return new Finish(part)
}

export type {LobbyWallId} from './lobbyWallIds.ts'
