import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {color, vec3} from 'three/tsl'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'

const tau = 2 * Math.PI
const triadPitch = 0.011
const linePitch = 0.0055
/** Gaussian pixel filter with a roll-off to zero at half a cycle per pixel, across either screen axis. */
const retained = (phase: Node<'float'>) => {
  const dx = phase.dFdx().abs()
  const dy = phase.dFdy().abs()
  const resolved = dx.max(dy).smoothstep(0.65 * Math.PI, Math.PI).oneMinus()
  return dx.pow2().add(dy.pow2()).mul(-0.5 * 0.48 ** 2).exp().mul(resolved)
}

/** An aperture-grille CRT frozen on one frame. */
export default class PhosphorCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Phosphor: red, green and blue stripes glow through a smoked CRT faceplate, cut across by dark scan lines.'
  override readonly strength = 1
  override readonly title = 'Aperture-grille phosphor'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the phosphor stripes, gaps and scan lines are filtered independently down to their average intensity',
      },
      {
        base: 'light',
        description: `emissive RGB triads every ${millimeters(triadPitch * this.scale)} under smoked, reflective glass`,
      },
      {
        base: 'texture',
        description: 'each RGB channel lights its own stripes; the picture stays still, like a paused CRT display',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {image, position}: CanvasSurface) {
    const phase = position.x.mul(tau / triadPitch).toVar('phosphorPhase')
    const stripes = vec3(0, -tau / 3, -2 * tau / 3).add(phase).cos().mul(retained(phase).mul(0.59)).add(1)
    // The grille cuts across all three lobes between their peaks. Filter it at its own, higher frequency.
    const grille = phase.mul(3)
    const gap = grille.cos().mul(retained(grille).mul(0.22)).add(1)
    const line = position.y.mul(tau / linePitch)
    const scan = line.cos().mul(retained(line).mul(0.32)).add(1)
    // The phosphor is emissive, but the tinted faceplate still reflects the room, even over black pixels.
    material.emissiveNode = image.mul(stripes).mul(gap).mul(scan).mul(0.82)
    material.colorNode = color(0x17_1E_25)
    material.roughness = 0.39
    material.clearcoat = 0.38
    material.clearcoatRoughness = 0.19
  }
}
