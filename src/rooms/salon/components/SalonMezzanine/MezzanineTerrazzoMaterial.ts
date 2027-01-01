import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, normalWorldGeometry, positionWorld} from 'three/tsl'

import salon from '#src/lib/gallery/salon.ts'
import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import {line} from '#src/lib/materials/filters.ts'
import TerrazzoFloorMaterial, {blackTerrazzo, venetianTerrazzo} from '#src/lib/materials/TerrazzoFloorMaterial.ts'

const {center: [centerX, centerZ]} = salon
const {size: [width, depth]} = salonMezzanine
/** how far the dark border reaches in from the walls’ center lines, narrower than downstairs to suit the walks */
const border = 0.55

/** The ground floor’s terrazzo for the walks upstairs: the same light field in a dark border, which a brass strip divides where the inlays downstairs do. Honed, not mirrored at the ground floor’s reflection plane. */
export default class MezzanineTerrazzoMaterial extends TerrazzoFloorMaterial {
  constructor() {
    super({
      center: salon.center,
      size: [width, depth],
      field: venetianTerrazzo,
      border: blackTerrazzo,
      inset: border,
      reflections: false,
    })
    // how far the point lies beyond the field’s edge, toward the nearest wall
    const beyond = max(positionWorld.x.sub(centerX).abs().sub(width / 2), positionWorld.z.sub(centerZ).abs().sub(depth / 2)).add(border)
    const strip = line(beyond, 0.01).mul(normalWorldGeometry.y.step(0.5)).toVar('mezzanineStrip')
    this.colorNode = mix(this.colorNode as Node<'vec3'>, color(hsl.integer(81, 60, 69)), strip)
    this.roughnessNode = mix(this.roughnessNode as Node<'float'>, float(0.18), strip)
    this.metalnessNode = max(this.metalnessNode as Node<'float'>, strip)
  }
}
