import type {Node} from 'three/webgpu'

import {normalView, positionViewDirection, refract} from 'three/tsl'

import FlashLightingModel from '../lib/FlashLightingModel.ts'

type Vec3 = Node<'vec3'>

/**
 * Physical lighting for a polished stone whose crystals flash with color when light reflects off the fine layers inside them, the schiller of labradorite and larvikite.
 *
 * Each crystal’s layers lie parallel to one plane, `lamella` (its normal in view space). Light refracts into the stone (`ior`), reflects off them like off a mirror and refracts back out, so a crystal lights up in its `schiller` color only while the half vector between the light and the eye, both bent into the stone, lines up with the normal of its layers, within a lobe as narrow as `sharpness` makes it. So one crystal after another flashes and goes dark again as the eye or the light moves.
 *
 * The light of the room round it, which comes from everywhere, makes the flashes too, only fainter and broader: they are worked out as though it all came from overhead, the way the light of a room mostly falls.
 */
export default class SchillerLightingModel extends FlashLightingModel {
  constructor(readonly lamella: Vec3, schiller: Vec3, sharpness: number, readonly ior: number) {
    super(schiller, {
      directFocus: sharpness,
      indirectFocus: sharpness / 4,
      indirectStrength: 0.25,
    })
  }

  protected override flash(direction: Vec3, sharpness: number) {
    const inward = (toward: Vec3) => refract(toward.negate(), normalView, 1 / this.ior).negate()
    const half = inward(direction).add(inward(positionViewDirection)).normalize()
    return half.dot(this.lamella).abs().pow(sharpness)
  }
}
