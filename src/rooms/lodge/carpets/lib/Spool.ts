import type {DataTexture, Node} from 'three/webgpu'

import {float, texture, vec2} from 'three/tsl'

import noiseTile from '#src/lib/materials/noiseTile.ts'

/** One small tile of noise, from which a carpet spins the variation of its wool at every scale. Whatever gets too fine for the pixels averages out through its mips. */
export default class Spool {
  readonly map: DataTexture

  constructor(seed: string, private readonly size = 256) {
    this.map = noiseTile({
      name: `Wool of ${seed}`,
      seed,
      size,
    })
  }

  /** Four noises from −0.5 to 0.5 that change `x` and `z` times a meter, for what spans but a few pixels: up close, they show the facets of the texture’s filter. */
  read(place: Node<'vec2'>, x: number, z = x) {
    return texture(this.map, place.mul(vec2(x / this.size, z / this.size))).sub(0.5)
  }

  /** The same for broad changes that span many pixels, rounded between the texels. */
  readBroad(place: Node<'vec2'>, x: number, z = x) {
    const at = place.mul(vec2(x, z))
    return texture(this.map, at.floor().add(at.fract().smoothstep(0, 1)).add(0.5).div(this.size)).level(float(0)).sub(0.5)
  }
}
