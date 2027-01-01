/** the ids of the finishes the Lobby’s walls can wear, the one they wear without `?lobby_wall` first; `index.ts` holds the material of each */
export const lobbyWallIds = ['cipollino', 'precut', 'onionskin', 'reeded', 'fanlight', 'tamped'] as const
/** the id of one of the finishes */
export type LobbyWallId = typeof lobbyWallIds[number]

export const isLobbyWallId = (value: unknown): value is LobbyWallId => (lobbyWallIds as ReadonlyArray<unknown>).includes(value)
