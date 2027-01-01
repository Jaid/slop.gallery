import optis from 'optis'
import readPermalink from 'read-permalink'

/** In review order. Keep the permalink reader independent of the shaders. */
export const lobbyWallIds = ['sieve', 'verdello', 'cosmati', 'iris', 'pelagic'] as const
export type LobbyWallId = typeof lobbyWallIds[number]

const schema = optis({
  defaults: {lobby_wall: ''},
  normalizations: {
    lobby_wall(value: unknown): LobbyWallId | '' {
      return lobbyWallIds.find(id => id === value) ?? ''
    },
  },
})

/** The finish to put on the Lobby walls instead of the default, if any. */
export function readLobbyWall(input: URL | string = typeof location === 'undefined' ? '' : location.href): LobbyWallId | '' {
  return readPermalink(input, {schema}).lobby_wall
}
