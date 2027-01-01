import type {LobbyWallId} from './lobbyWallIds.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import {isLobbyWallId, lobbyWallIds} from './lobbyWallIds.ts'

const [defaultLobbyWall] = lobbyWallIds
const lobbyWallSchema = optis({
  defaults: {lobby_wall: defaultLobbyWall},
  normalizations: {
    lobby_wall(value: unknown): LobbyWallId {
      return isLobbyWallId(value) ? value : defaultLobbyWall
    },
  },
})

/** Read the `?lobby_wall`, the id of the finish the Lobby’s walls and their trim wear; the first one for none or an id no finish has. */
export function readLobbyWall(input: URL | string = typeof location === 'undefined' ? '' : location.href): LobbyWallId {
  return readPermalink(input, {schema: lobbyWallSchema}).lobby_wall
}

/** the id of the finish the Lobby’s walls wear on this page, read once at startup */
export const lobbyWall = readLobbyWall()
