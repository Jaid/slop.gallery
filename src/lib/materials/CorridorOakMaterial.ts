import hsl from 'okhsl'

import GrainedWoodMaterial from './GrainedWoodMaterial.ts'

/** Oiled white oak, board-mapped on the Lodge reveal and flowing along each crook in the Corridor. Tints baked into the framing pick out smoked joints and pegs. */
export default class CorridorOakMaterial extends GrainedWoodMaterial {
  constructor() {
    super({
      heartwood: [hsl.integer(50, 55, 37), hsl.integer(66, 53, 62)],
      latewood: hsl.integer(46, 52, 23),
    }, {
      roughness: 0.49,
      envMapIntensity: 0.28,
    })
    this.vertexColors = true
  }
}
