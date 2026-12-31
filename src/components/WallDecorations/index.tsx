import type {WallDecorationsProps} from '#src/components/Scene/WallSurface.tsx'

import Branch from 'branch-component'

import MainEntrance from '#component/MainEntrance'

/** The Lobby’s entrance surround. */
export default function WallDecorations({wall}: WallDecorationsProps) {
  return <Branch if={wall.id === 'lobby-north'} then={MainEntrance} />
}
