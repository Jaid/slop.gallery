import type LobbyFinish from './LobbyFinish.ts'
import type {LobbyWallId} from './wallParameter.ts'

import CipollinoMaterial from './CipollinoMaterial.ts'
import CosmatiMaterial from './CosmatiMaterial.ts'
import IrisMaterial from './IrisMaterial.ts'
import PelagicMaterial from './PelagicMaterial.ts'
import VerdelloMaterial from './VerdelloMaterial.ts'

/** Only the selected wall builds its graph, and only if the Lobby is in reach. */
export const lobbyWalls = {
  sieve: CipollinoMaterial,
  verdello: VerdelloMaterial,
  cosmati: CosmatiMaterial,
  iris: IrisMaterial,
  pelagic: PelagicMaterial,
} satisfies Record<LobbyWallId, new () => LobbyFinish>
