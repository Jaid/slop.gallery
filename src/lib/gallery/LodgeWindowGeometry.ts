import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Path, Shape, Vector2} from 'three/webgpu'

import {clippedRectangle, mergeParts} from '../geometry.ts'
import {corridorHall} from './corridorHall.ts'
import {lodgeWindow} from './lodge.ts'

function box(width: number, height: number, depth: number, x: number, y: number, z: number) {
  const geometry = new BoxGeometry(width, height, depth)
  return geometry.translate(x, y, z)
}
/** A wood-lined recess with its only pane at the Corridor end, where a brass collar meets the faience. */
export default class LodgeWindowGeometry {
  readonly casing: BufferGeometry
  readonly frame: BufferGeometry
  readonly glass: BoxGeometry
  readonly lining: BufferGeometry

  constructor() {
    const {roomX, tunnelX, z, bottom, top, width, lining, glassThickness} = lodgeWindow
    const height = top - bottom
    const y = (bottom + top) / 2
    const faceX = corridorHall.x + corridorHall.clearHalfWidth
    // Four flush panels meet the flat wall face without clipping the opening or the coffer above it.
    const frame = (from: number, to: number, border: number) => {
      const x = (from + to) / 2
      return [
        ...[-1, 1].map(side => box(to - from, border, width + border * 2, x, y + side * (height + border) / 2, z)),
        ...[-1, 1].map(side => box(to - from, height, border, x, y, z + side * (width + border) / 2)),
      ]
    }
    const mouth = (outer: ReadonlyArray<Vector2>, inner: ReadonlyArray<Vector2>, back: number, depth: number) => {
      const shape = new Shape([...outer])
      shape.holes.push(new Path([...inner]))
      const collar = new ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
      })
      return collar.rotateY(-Math.PI / 2).translate(back, y, z)
    }
    const splice = faceX + 0.38
    this.lining = mergeParts(frame(splice, roomX, lining))
    // The enamel folds back into the recess before giving way to the Lodge’s wood.
    const surround = mouth(clippedRectangle(width + 0.308, height + 0.308, 0.088), [new Vector2(-width / 2, -height / 2), new Vector2(width / 2, -height / 2), new Vector2(width / 2, height / 2), new Vector2(-width / 2, height / 2)], faceX, 0.04)
    this.casing = mergeParts([surround, ...frame(faceX, splice, lining)])
    this.glass = box(glassThickness, height, width, tunnelX + glassThickness / 2, y, z)
    // The pane remains in its old plane. The narrow stop lies behind it; the outer collar holds the reveal to the new wall finish.
    const stop = 0.035
    this.frame = mergeParts([
      ...[-1, 1].flatMap(side => [
        box(0.026, stop, width, tunnelX + glassThickness + 0.013, y + side * (height - stop) / 2, z),
        box(0.026, height - 2 * stop, stop, tunnelX + glassThickness + 0.013, y, z + side * (width - stop) / 2),
      ]),
      mouth(clippedRectangle(width + 0.26, height + 0.26, 0.073), clippedRectangle(width + 0.224, height + 0.224, 0.063), faceX - 0.038, 0.016),
    ])
  }

  dispose() {
    this.lining.dispose()
    this.casing.dispose()
    this.glass.dispose()
    this.frame.dispose()
  }
}
