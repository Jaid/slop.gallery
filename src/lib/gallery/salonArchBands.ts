import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import {mergeParts} from '../geometry.ts'
import {openingShape} from './architecture.ts'
import {openingCasingFronts, openingPlinth, wallOpeningTrim} from './architectureDimensions.ts'
import {lobbyBalcony, salonArch, salonArchZ} from './lobbyBalcony.ts'

/** Metal inlays on the two faces of the arch, picked up in the bronze of the Lobby’s rail and the gilding of the Salon’s. The stepped impost marks where the segmental head meets the two jambs. */
export default function salonArchBands(side: -1 | 1) {
  const front = openingCasingFronts.classic
  const hole = {
    ...salonArch,
    u: 0,
  }
  const outline = (offset: number) => openingShape(hole, offset, openingPlinth.height).getPoints(24).slice(1)
  // Trace both edges of the bead in opposite directions, leaving its foot open for the walk.
  const bead = new ExtrudeGeometry(new Shape([...outline(0.055), ...outline(0.034).toReversed()]), {
    depth: 0.012,
    bevelEnabled: false,
  })
  const parts: Array<BufferGeometry> = [bead.translate(0, 0, front - 0.002)]
  const spring = hole.height - hole.rise
  for (const sign of [-1, 1]) {
    const band = (width: number, y: number, height: number, projection: number) => {
      const cap = new BoxGeometry(width, height, projection)
      return cap.translate(sign * (hole.width / 2 + width / 2 + 0.004), y, front + projection / 2 - 0.004)
    }
    parts.push(band(wallOpeningTrim, openingPlinth.height + 0.012, 0.024, 0.051))
    parts.push(band(wallOpeningTrim, spring - 0.046, 0.046, 0.024))
    parts.push(band(wallOpeningTrim + 0.035, spring, 0.046, 0.055))
  }
  return mergeParts(parts).rotateY(side * Math.PI / 2).translate(lobbyBalcony.outerX, lobbyBalcony.floorY, salonArchZ)
}
