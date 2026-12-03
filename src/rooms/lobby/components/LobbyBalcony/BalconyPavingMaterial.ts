import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, max, mix, normalWorldGeometry, positionWorld} from 'three/tsl'

import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {line} from '#src/lib/materials/filters.ts'
import {TravertineFloorMaterial} from '#src/lib/materials/travertine/index.ts'

const {chamfer, innerX, innerZ} = lobbyBalcony

/** A double inlay of dark green stone follows the inner edge round both clipped corners. The tiles start from the edge and are honed, not mirrored at the ground floor’s reflection plane. */
export default class BalconyPavingMaterial extends TravertineFloorMaterial {
  constructor() {
    super({
      origin: [-innerX, innerZ],
      tile: 1.2,
      reflections: false,
    })
    const x = positionWorld.x.abs()
    // How far into the deck from its edge: the farthest past any of the well’s straight sides, which miters the inlay at the corners.
    const inset = max(x.sub(innerX), positionWorld.z.sub(innerZ), x.add(positionWorld.z).sub(innerX + innerZ - chamfer).mul(Math.SQRT1_2))
    const bands = max(line(inset.sub(0.27), 0.026), line(inset.sub(0.35), 0.008))
    this.colorNode = mix(this.colorNode as Node<'vec3'>, color(hsl.integer(159, 21, 33)), bands.mul(normalWorldGeometry.y.step(0.5)))
  }
}
