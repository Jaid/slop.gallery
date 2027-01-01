import type {NodeMaterial} from 'three/webgpu'

import FountainBenches from '#component/FountainBenches'
import LobbyFloor from '#component/LobbyFloor'
import LobbyVault from '#component/LobbyVault'
import {limestone} from '#src/lib/materials/LimestoneMaterial.ts'
import LobbyFountain from '#src/rooms/lobby/components/LobbyFountain/index.tsx'
import slopGallery from '#src/worlds/gallery/index.ts'

import {chandelierLamps} from '../../lamps.ts'
import LobbyBalcony from '../LobbyBalcony/index.tsx'

const room = slopGallery.room('lobby')
const lamps = chandelierLamps.map(id => room.room.globalId(id))

/** The Lobby has no flat ceiling: its glazed vault rises above two stories, lit by its chandeliers and the sun. */
export default function LobbyRoom({cladding, glass, plaster, stone}: Omit<Parameters<typeof LobbyFloor>[0], 'room'> & {
  /** the cladding on the lower walls, which the vault’s north lunette continues */
  cladding: NodeMaterial
  /** the celadon plaster of the balcony’s picture walls, which the vault’s south lunette continues */
  plaster: NodeMaterial
}) {
  return <>
    <group name='lobby-room' position={[room.center[0], 0, room.center[1]]}>
      <LobbyFloor glass={glass} room={room} stone={stone} />
      <LobbyVault cladding={cladding} lamps={lamps} plaster={plaster} stone={limestone()} />
    </group>
    <LobbyBalcony stone={limestone()} />
    <LobbyFountain />
    <FountainBenches />
  </>
}
