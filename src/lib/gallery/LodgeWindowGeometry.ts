import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry} from 'three/webgpu'

import {mergeParts} from '../geometry.ts'
import {lodgeWindow} from './lodge.ts'

/** A wood-lined through-wall recess with its only pane at the tunnel end. */
export default class LodgeWindowGeometry {
  readonly frame: BufferGeometry
  readonly glass: BoxGeometry
  readonly lining: BufferGeometry

  constructor() {
    const {roomX, tunnelX, z, bottom, top, width, lining, glassThickness} = lodgeWindow
    const height = top - bottom
    const y = (bottom + top) / 2
    // The entire opening is below the tiled vault’s spring, so all four boards end flush with the same vertical face.
    const panel = (from: number, to: number, startZ: number, depth: number) => {
      const board = new BoxGeometry(roomX - tunnelX, to - from, depth)
      return board.translate((roomX + tunnelX) / 2, (from + to) / 2, startZ + depth / 2)
    }
    this.lining = mergeParts([
      panel(bottom - lining, bottom, z - width / 2 - lining, width + lining * 2),
      panel(top, top + lining, z - width / 2 - lining, width + lining * 2),
      panel(bottom, top, z - width / 2 - lining, lining),
      panel(bottom, top, z + width / 2, lining),
    ])
    const pane = new BoxGeometry(glassThickness, height, width)
    this.glass = pane.translate(tunnelX + glassThickness / 2, y, z)
    // A narrow brass stop makes the recessed pane legible without a second room-side sheet.
    const stop = 0.035
    this.frame = mergeParts([
      ...[bottom + stop / 2, top - stop / 2].map(level => {
        const horizontalStop = new BoxGeometry(0.025, stop, width)
        return horizontalStop.translate(tunnelX + glassThickness + 0.0125, level, z)
      }),
      ...[-1, 1].map(side => {
        const verticalStop = new BoxGeometry(0.025, height - stop * 2, stop)
        return verticalStop.translate(tunnelX + glassThickness + 0.0125, y, z + side * (width - stop) / 2)
      }),
    ])
  }

  dispose() {
    this.lining.dispose()
    this.glass.dispose()
    this.frame.dispose()
  }
}
