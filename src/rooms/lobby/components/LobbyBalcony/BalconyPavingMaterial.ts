import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, max, mix, normalWorldGeometry, positionWorld} from 'three/tsl'

import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {line} from '#src/lib/materials/filters.ts'
import {TravertineFloorMaterial} from '#src/lib/materials/travertine/index.ts'

/** A double inlay of dark green stone turns both corners of the gallery. The tiles are honed, not mirrored at the ground floor’s reflection plane. */
export default class BalconyPavingMaterial extends TravertineFloorMaterial {
  constructor() {
    super({
      origin: [-lobby.width / 2, lobby.northZ],
      tile: 1.2,
      reflections: false,
    })
    const inset = max(positionWorld.x.abs().sub(lobbyBalcony.innerX), positionWorld.z.negate().add(lobbyBalcony.innerZ))
    const bands = max(line(inset.sub(0.27), 0.026), line(inset.sub(0.35), 0.008))
    this.colorNode = mix(this.colorNode as Node<'vec3'>, color(hsl.integer(159, 21, 33)), bands.mul(normalWorldGeometry.y.step(0.5)))
  }
}
