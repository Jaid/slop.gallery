import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintMicaSnow, {flakePitch, glintCone, gritPitch, lumpPitch, snowBlur, steepest} from './paintMicaSnow.ts'

/** An angle in radians in whole degrees. */
const degrees = (radians: number) => Math.round(radians * 180 / Math.PI)

/** The Frost Orb’s: its print frosted like a Victorian Christmas card, a sugary crust standing on the picture’s snow and frost, thickly sifted with glittering mica flakes, and the rest under a thin glaze of clear ice. It finds the snow in the picture itself, so it frosts whatever winter the orb’s storm left on a work. */
export default class MicaSnowCanvasMaterial extends CanvasMaterial {
  /** how thick the sugary crust stands on the picture’s snow, from none at 0 to fully raised at 1 */
  readonly crust = 1
  override readonly description = 'Mica snow: a winter print frosted like a Victorian Christmas card, a sugary crust on its snow and frost, sifted thickly with hexagonal mica flakes that flash ice-white and cold blue, the rest under a thin glaze of clear ice.'
  /** how many of the places a flake could lie hold one on the picture’s snow, from none at 0 to all at 1 */
  readonly drift = 0.75
  /** how many of the places a flake could lie hold one where the picture shows no snow, from none at 0 to all at 1 */
  readonly dusting = 0.08
  /** how much each flake splits the light into a cold color of its own, from white flashes at 0 to fully ice-blue, cyan or violet at 1 */
  readonly fire = 0.45
  /** how glossy the clear ice glaze over the rest of the picture is, from matte ink at 0 to a full glaze at 1 */
  readonly glaze = 0.3
  override readonly strength = 0.75
  override readonly title = 'Mica snow'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: `each flake glints where its face turns within about ${degrees(glintCone)}° of halfway between the key lamp and the eye; the flakes on the crust lie tilted up to ${degrees(Math.atan(steepest[1]))}°, those on the glaze up to ${degrees(Math.atan(steepest[0]))}°, so walking past a work, its snow keeps glittering while the rest only flashes now and then`,
      },
      {
        base: 'distance',
        description: `mica flakes, ${millimeters(this.scale * flakePitch)} apart, glint one by one while they span a couple of pixels; from afar each glint is one flake standing for all it covers, over a wider cone and fainter; the crust’s lumps ${millimeters(lumpPitch)} apart fade out at ${fades(lumpPitch, this.scale)}, its grit ${millimeters(gritPitch)} apart at ${fades(gritPitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'the strongest lamp at the print is the key, whose glints off the flakes, ice-white, cyan, blue or violet, add to the physical shading and fade as it grazes the print; the crust is matte and lumpy with a cold sheen at grazing angles; the rest lies under a glossy ice clearcoat',
      },
      {
        base: 'texture',
        description: `RGB: snow wherever it is pale and nearly gray, or pale and bluer, but neither skin nor a blue sky, blurred over ${millimeters(snowBlur)}, gets the crust and ${Math.round(this.drift / this.dusting)}× as many flakes, whitened a little toward fresh snow; the rest is tinted a little cold under the glaze`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintMicaSnow(material, surface, {
      crust: this.crust,
      drift: this.drift,
      dusting: this.dusting,
      fire: this.fire,
      glaze: this.glaze,
      scale: this.scale,
    })
  }
}
