import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import {mergeParts} from '../geometry.ts'
import corridorHall from './corridorHall.ts'
import {lodgeWindow} from './lodge.ts'

/** how far the lining runs on past the face of the Corridor’s wall, into the back of the casing that frames it there */
const intoCasing = 0.005

/** A wood-lined through-wall recess with its only pane at the Corridor’s end, just behind the face of the Corridor’s wall, where the lining ends in the casing that frames it. */
export default class LodgeWindowGeometry {
  readonly frame: BufferGeometry
  readonly glass: BoxGeometry
  readonly lining: BufferGeometry

  constructor() {
    const {roomX, tunnelX, z, bottom, top, width, lining, glassThickness} = lodgeWindow
    const height = top - bottom
    const y = (bottom + top) / 2
    const corridorX = corridorHall.centerX + corridorHall.faceX - intoCasing
    const panel = (from: number, to: number, startZ: number, depth: number) => {
      const shape = new Shape
      shape.moveTo(roomX, from)
      shape.lineTo(roomX, to)
      shape.lineTo(corridorX, to)
      shape.lineTo(corridorX, from)
      shape.closePath()
      const liningPanel = new ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
      })
      return liningPanel.translate(0, 0, startZ)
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
